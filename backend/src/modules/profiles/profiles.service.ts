import { Injectable, NotFoundException } from '@nestjs/common';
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
}
