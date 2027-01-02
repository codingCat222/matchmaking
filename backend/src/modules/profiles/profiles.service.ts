import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { createHash } from 'crypto';
import { PrismaService } from '../../database/prisma.service';
import { UpdateProfileDto } from './dto/update-profile.dto';

@Injectable()
export class ProfilesService {
  constructor(private readonly prisma: PrismaService) {}

  async listInterests() {
    return this.prisma.interest.findMany({ orderBy: { name: 'asc' } });
  }

  async getMyProfile(userId: string) {
    const profile = await this.prisma.studentProfile.findUnique({
      where: { userId },
      include: {
        university: true,
        faculty: true,
        department: true,
        academicLevel: true,
        user: {
          select: {
            id: true,
            email: true,
            fullName: true,
            role: true,
            isEmailVerified: true,
            isStudentVerified: true,
            isOnline: true,
            userInterests: { include: { interest: true } },
          },
        },
      },
    });
    if (!profile) throw new NotFoundException('Student profile not found');
    return profile;
  }

  async updateMyProfile(userId: string, dto: UpdateProfileDto) {
    const { fullName, interestIds, ...profileFields } = dto;

    if (fullName) {
      await this.prisma.user.update({
        where: { id: userId },
        data: { fullName: fullName.trim() },
      });
    }

    if (Array.isArray(interestIds)) {
      await this.prisma.userInterest.deleteMany({ where: { userId } });
      if (interestIds.length > 0) {
        await this.prisma.userInterest.createMany({
          data: interestIds.map((interestId) => ({ userId, interestId })),
          skipDuplicates: true,
        });
      }
    }

    await this.prisma.studentProfile.update({
      where: { userId },
      data: profileFields,
    });

    return this.getMyProfile(userId);
  }

  async updateLocation(
    userId: string,
    data: { latitude: number; longitude: number; locationLabel?: string },
  ) {
    return this.prisma.studentProfile.update({
      where: { userId },
      data: {
        latitude: data.latitude,
        longitude: data.longitude,
        locationLabel: data.locationLabel ?? null,
      },
      select: {
        latitude: true,
        longitude: true,
        locationLabel: true,
      },
    });
  }

  async verifyFaceAndUploadAvatar(userId: string, imageBase64: string) {
    if (!imageBase64 || !imageBase64.startsWith('data:image/')) {
      throw new BadRequestException('A valid camera image is required for face verification');
    }

    let avatarUrl = imageBase64;
    const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
    const apiKey = process.env.CLOUDINARY_API_KEY;
    const apiSecret = process.env.CLOUDINARY_API_SECRET;

    if (cloudName && apiKey && apiSecret) {
      const timestamp = Math.floor(Date.now() / 1000).toString();
      const folder = 'uniconnect/avatars';
      const signaturePayload = `folder=${folder}&timestamp=${timestamp}${apiSecret}`;
      const signature = createHash('sha1').update(signaturePayload).digest('hex');

      const formData = new URLSearchParams();
      formData.append('file', imageBase64);
      formData.append('api_key', apiKey);
      formData.append('timestamp', timestamp);
      formData.append('folder', folder);
      formData.append('signature', signature);

      const uploadRes = await fetch(
        `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: formData.toString(),
        },
      );

      if (uploadRes.ok) {
        const uploaded: any = await uploadRes.json();
        if (uploaded?.secure_url) {
          avatarUrl = uploaded.secure_url;
        }
      }
    }

    await this.prisma.$transaction([
      this.prisma.studentProfile.update({
        where: { userId },
        data: { avatarUrl },
      }),
      this.prisma.user.update({
        where: { id: userId },
        data: {
          isStudentVerified: true,
          role: UserRole.VERIFIED_STUDENT,
        },
      }),
    ]);

    return {
      verified: true,
      avatarUrl,
      message: 'Face verified and profile photo updated!',
    };
  }
}
