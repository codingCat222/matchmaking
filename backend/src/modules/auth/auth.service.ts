import {
  BadRequestException,
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { AccountStatus, Gender, RelationshipIntention, UserRole } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { createHash, randomBytes } from 'crypto';
import { calculateAge } from '../../common/utils/age.util';
import { PrismaService } from '../../database/prisma.service';
import { MailService } from '../mail/mail.service';
import { AiMatchmakerService } from '../matchmaking/ai-matchmaker.service';
import { ChangePasswordDto, LoginDto, RegisterDto } from './dto/auth.dto';

@Injectable()
export class AuthService {
  private readonly passkeyChallenges = new Map<string, { challenge: string; expiresAt: number }>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly aiMatchmaker: AiMatchmakerService,
    private readonly mailService: MailService,
  ) {}

  async register(dto: RegisterDto) {
    const email = dto.email.toLowerCase().trim();
    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing) {
      throw new ConflictException('An account with this email already exists');
    }

    const university = await this.prisma.university.findUnique({
      where: { id: dto.universityId },
    });
    if (!university) {
      throw new BadRequestException('Selected university was not found');
    }

    const age = calculateAge(dto.dateOfBirth);
    const intention = dto.relationshipIntention ?? RelationshipIntention.FRIENDSHIP;
    if ((intention === RelationshipIntention.DATING || intention === RelationshipIntention.BOTH) && age < 18) {
      throw new BadRequestException('Students must be at least 18 years old to opt into dating matchmaking');
    }

    const emailDomain = email.split('@')[1] ?? '';
    const matchesInstitutionalDomain =
      emailDomain === university.emailDomain ||
      emailDomain.endsWith(`.${university.emailDomain}`);

    const passwordHash = await bcrypt.hash(dto.password, 10);
    const emailVerifyToken = randomBytes(24).toString('hex');

    const user = await this.prisma.user.create({
      data: {
        email,
        passwordHash,
        fullName: dto.fullName.trim(),
        role: matchesInstitutionalDomain ? UserRole.VERIFIED_STUDENT : UserRole.STUDENT,
        status: AccountStatus.ACTIVE,
        isEmailVerified: matchesInstitutionalDomain,
        isStudentVerified: matchesInstitutionalDomain,
        emailVerifyToken,
        isOnline: true,
        profile: {
          create: {
            gender: dto.gender,
            dateOfBirth: new Date(dto.dateOfBirth),
            matricNumber: dto.matricNumber?.trim() || null,
            universityId: dto.universityId,
            facultyId: dto.facultyId,
            departmentId: dto.departmentId,
            academicLevelId: dto.academicLevelId,
            relationshipIntention: intention,
          },
        },
        matchPreference: {
          create: {
            isEnabled: age >= 18,
            intention,
            preferredGenders:
              dto.gender === Gender.MALE
                ? [Gender.FEMALE]
                : dto.gender === Gender.FEMALE
                  ? [Gender.MALE]
                  : [],
            minAge: Math.max(18, age - 3),
            maxAge: Math.min(35, age + 4),
          },
        },
      },
      include: {
        profile: {
          include: {
            university: true,
            faculty: true,
            department: true,
            academicLevel: true,
          },
        },
      },
    });

    const tokens = await this.issueTokens(user.id, user.email, user.role);
    const autoMatch = await this.aiMatchmaker.generateAiMatch(user.id, intention).catch(() => null);

    // Non-blocking Primary-inbox welcome email with UniConnect flyer at top
    this.mailService
      .sendWelcomeEmail(user.email, user.fullName, user.profile?.department?.name)
      .catch(() => {});

    return {
      user: this.sanitizeUser(user),
      autoMatch,
      ...tokens,
    };
  }

  async login(dto: LoginDto) {
    const email = dto.email.toLowerCase().trim();
    const user = await this.prisma.user.findUnique({
      where: { email },
      include: {
        profile: {
          include: {
            university: true,
            faculty: true,
            department: true,
            academicLevel: true,
          },
        },
      },
    });

    if (!user) {
      throw new UnauthorizedException('Invalid email or password');
    }

    if (user.status === AccountStatus.SUSPENDED) {
      throw new UnauthorizedException('Your account has been suspended. Contact an administrator.');
    }

    const validPassword = await bcrypt.compare(dto.password, user.passwordHash);
    if (!validPassword) {
      throw new UnauthorizedException('Invalid email or password');
    }

    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        isOnline: true,
        lastActiveAt: new Date(),
        status: user.status === AccountStatus.DEACTIVATED ? AccountStatus.ACTIVE : user.status,
      },
    });

    const tokens = await this.issueTokens(user.id, user.email, user.role);

    return {
      user: this.sanitizeUser(user),
      ...tokens,
    };
  }

  async refresh(refreshToken: string) {
    const tokenHash = this.hashToken(refreshToken);
    const stored = await this.prisma.refreshToken.findUnique({
      where: { tokenHash },
      include: { user: true },
    });

    if (!stored || stored.revokedAt || stored.expiresAt < new Date()) {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }

    await this.prisma.refreshToken.update({
      where: { id: stored.id },
      data: { revokedAt: new Date() },
    });

    const tokens = await this.issueTokens(stored.user.id, stored.user.email, stored.user.role);
    return {
      user: this.sanitizeUser(stored.user),
      ...tokens,
    };
  }

  async logout(userId: string, refreshToken?: string) {
    if (refreshToken) {
      await this.prisma.refreshToken.updateMany({
        where: { userId, tokenHash: this.hashToken(refreshToken) },
        data: { revokedAt: new Date() },
      });
    } else {
      await this.prisma.refreshToken.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }

    await this.prisma.user.update({
      where: { id: userId },
      data: { isOnline: false, lastActiveAt: new Date() },
    });

    return { success: true };
  }

  async changePassword(userId: string, dto: ChangePasswordDto) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new UnauthorizedException();

    const valid = await bcrypt.compare(dto.currentPassword, user.passwordHash);
    if (!valid) {
      throw new BadRequestException('Current password is incorrect');
    }

    const passwordHash = await bcrypt.hash(dto.newPassword, 10);
    await this.prisma.user.update({
      where: { id: userId },
      data: { passwordHash },
    });

    return { message: 'Password updated successfully' };
  }

  async me(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        profile: {
          include: {
            university: true,
            faculty: true,
            department: true,
            academicLevel: true,
          },
        },
        userInterests: {
          include: { interest: true },
        },
        matchPreference: true,
      },
    });
    if (!user) throw new UnauthorizedException();
    return this.sanitizeUser(user);
  }

  private async issueTokens(userId: string, email: string, role: UserRole) {
    const payload = { sub: userId, email, role };
    const accessSecret = this.configService.get<string>('jwt.accessSecret') ?? 'unilink-dev-access-secret';
    const accessExpiresIn = (this.configService.get<string>('jwt.accessExpiresIn') ?? '15m') as any;

    const accessToken = await this.jwtService.signAsync(payload, {
      secret: accessSecret,
      expiresIn: accessExpiresIn,
    });

    const refreshToken = randomBytes(40).toString('hex');
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    await this.prisma.refreshToken.create({
      data: {
        userId,
        tokenHash: this.hashToken(refreshToken),
        expiresAt,
      },
    });

    return { accessToken, refreshToken };
  }

  private hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  private sanitizeUser(user: any) {
    const { passwordHash, emailVerifyToken, passwordResetToken, ...rest } = user;
    return rest;
  }

  // --- WebAuthn Face ID / Touch ID Passkey Authentication ---
  async getPasskeyRegisterOptions(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, email: true, fullName: true },
    });
    if (!user) throw new UnauthorizedException('User not found');

    const challenge = randomBytes(32).toString('base64url');
    this.passkeyChallenges.set(`reg:${userId}`, {
      challenge,
      expiresAt: Date.now() + 5 * 60 * 1000,
    });

    const existing = await this.prisma.userPasskey.findMany({
      where: { userId },
      select: { credentialId: true },
    });

    return {
      challenge,
      user: {
        id: Buffer.from(user.id).toString('base64url'),
        name: user.email,
        displayName: user.fullName,
      },
      excludeCredentialIds: existing.map((e) => e.credentialId),
    };
  }

  async verifyPasskeyRegistration(
    userId: string,
    body: { credentialId: string; publicKey: string; deviceName?: string; clientDataJSON: string },
  ) {
    const expected = this.passkeyChallenges.get(`reg:${userId}`);
    if (!expected || expected.expiresAt < Date.now()) {
      throw new BadRequestException('Face ID challenge expired. Please try again.');
    }

    const clientData = JSON.parse(Buffer.from(body.clientDataJSON, 'base64url').toString('utf8'));
    if (clientData.challenge !== expected.challenge || clientData.type !== 'webauthn.create') {
      throw new BadRequestException('Invalid Face ID registration response');
    }

    this.passkeyChallenges.delete(`reg:${userId}`);

    await this.prisma.userPasskey.upsert({
      where: { credentialId: body.credentialId },
      update: {
        publicKey: body.publicKey,
        deviceName: body.deviceName || 'Device Face ID / Passkey',
      },
      create: {
        userId,
        credentialId: body.credentialId,
        publicKey: body.publicKey,
        deviceName: body.deviceName || 'Device Face ID / Passkey',
      },
    });

    return { enabled: true, message: 'Face ID / Touch ID enabled for 1-tap login!' };
  }

  async getPasskeyLoginOptions(email?: string) {
    const challenge = randomBytes(32).toString('base64url');
    const key = email?.trim().toLowerCase() || 'discoverable';
    this.passkeyChallenges.set(`login:${challenge}`, {
      challenge,
      expiresAt: Date.now() + 5 * 60 * 1000,
    });

    let allowCredentialIds: string[] = [];
    if (email?.trim()) {
      const user = await this.prisma.user.findUnique({
        where: { email: key },
        include: { passkeys: { select: { credentialId: true } } },
      });
      allowCredentialIds = user?.passkeys.map((p) => p.credentialId) ?? [];
    }

    return { challenge, allowCredentialIds };
  }

  async verifyPasskeyLogin(body: {
    credentialId: string;
    clientDataJSON: string;
  }) {
    const clientData = JSON.parse(Buffer.from(body.clientDataJSON, 'base64url').toString('utf8'));
    const storedChallenge = this.passkeyChallenges.get(`login:${clientData.challenge}`);
    if (!storedChallenge || storedChallenge.expiresAt < Date.now() || clientData.type !== 'webauthn.get') {
      throw new UnauthorizedException('Face ID login challenge expired or invalid');
    }
    this.passkeyChallenges.delete(`login:${clientData.challenge}`);

    const passkey = await this.prisma.userPasskey.findUnique({
      where: { credentialId: body.credentialId },
      include: {
        user: {
          include: {
            profile: {
              include: {
                university: true,
                faculty: true,
                department: true,
                academicLevel: true,
              },
            },
          },
        },
      },
    });

    if (!passkey || passkey.user.status === AccountStatus.SUSPENDED) {
      throw new UnauthorizedException('No Face ID passkey found for this device. Sign in with password first and enable Face ID in Profile.');
    }

    await this.prisma.user.update({
      where: { id: passkey.user.id },
      data: { isOnline: true, lastActiveAt: new Date() },
    });

    const tokens = await this.issueTokens(passkey.user.id, passkey.user.email, passkey.user.role);
    return {
      user: this.sanitizeUser(passkey.user),
      ...tokens,
    };
  }
}
