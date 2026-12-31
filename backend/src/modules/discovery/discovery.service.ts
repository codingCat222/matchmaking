import { Injectable } from '@nestjs/common';
import {
  AccountStatus,
  Gender,
  ProfileVisibility,
  RelationshipIntention,
} from '@prisma/client';
import { calculateAge } from '../../common/utils/age.util';
import { PrismaService } from '../../database/prisma.service';

export interface DiscoveryQuery {
  q?: string;
  facultyId?: string;
  departmentId?: string;
  academicLevelId?: string;
  levelNumber?: number;
  gender?: Gender;
  intention?: RelationshipIntention;
  interest?: string;
  skill?: string;
  minAge?: number;
  maxAge?: number;
  onlineOnly?: boolean;
  page?: number;
  limit?: number;
}

@Injectable()
export class DiscoveryService {
  constructor(private readonly prisma: PrismaService) {}

  async discoverStudents(currentUserId: string, query: DiscoveryQuery) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(40, Math.max(1, Number(query.limit) || 20));

    const blocks = await this.prisma.block.findMany({
      where: {
        OR: [{ blockerId: currentUserId }, { blockedId: currentUserId }],
      },
      select: { blockerId: true, blockedId: true },
    });

    const excludedIds = new Set<string>([currentUserId]);
    for (const b of blocks) {
      excludedIds.add(b.blockerId);
      excludedIds.add(b.blockedId);
    }

    const users = await this.prisma.user.findMany({
      where: {
        id: { notIn: Array.from(excludedIds) },
        status: AccountStatus.ACTIVE,
        ...(query.onlineOnly ? { isOnline: true } : {}),
        ...(query.q
          ? {
              OR: [
                { fullName: { contains: query.q, mode: 'insensitive' } },
                {
                  profile: {
                    OR: [
                      { bio: { contains: query.q, mode: 'insensitive' } },
                      { department: { name: { contains: query.q, mode: 'insensitive' } } },
                      { faculty: { name: { contains: query.q, mode: 'insensitive' } } },
                    ],
                  },
                },
              ],
            }
          : {}),
        profile: {
          is: {
            visibility: { not: ProfileVisibility.HIDDEN },
            ...(query.facultyId ? { facultyId: query.facultyId } : {}),
            ...(query.departmentId ? { departmentId: query.departmentId } : {}),
            ...(query.academicLevelId ? { academicLevelId: query.academicLevelId } : {}),
            ...(query.levelNumber ? { academicLevel: { levelNumber: Number(query.levelNumber) } } : {}),
            ...(query.gender ? { gender: query.gender } : {}),
            ...(query.intention ? { relationshipIntention: query.intention } : {}),
            ...(query.skill ? { skills: { has: query.skill } } : {}),
          },
        },
        ...(query.interest
          ? {
              userInterests: {
                some: {
                  interest: { name: { equals: query.interest, mode: 'insensitive' } },
                },
              },
            }
          : {}),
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
        userInterests: {
          include: { interest: true },
        },
      },
      orderBy: [{ isOnline: 'desc' }, { lastActiveAt: 'desc' }],
    });

    const filtered = users
      .map((u) => {
        const age = u.profile?.dateOfBirth ? calculateAge(u.profile.dateOfBirth) : null;
        return {
          userId: u.id,
          fullName: u.fullName,
          age,
          gender: u.profile!.gender,
          avatarUrl: u.profile!.avatarUrl,
          bio: u.profile!.bio,
          idealPartner: u.profile!.idealPartner,
          universityName: u.profile!.university.shortName,
          facultyName: u.profile!.faculty.name,
          departmentName: u.profile!.department.name,
          departmentCode: u.profile!.department.code,
          academicLevel: u.profile!.academicLevel.levelNumber,
          academicLevelLabel: u.profile!.academicLevel.label,
          intention: u.profile!.relationshipIntention,
          isVerified: u.isStudentVerified,
          isOnline: u.profile!.showOnlineStatus ? u.isOnline : false,
          interests: u.userInterests.map((ui) => ui.interest.name),
          skills: u.profile!.skills,
          visibility: u.profile!.visibility,
        };
      })
      .filter((s) => {
        if (query.minAge && s.age !== null && s.age < Number(query.minAge)) return false;
        if (query.maxAge && s.age !== null && s.age > Number(query.maxAge)) return false;
        return true;
      });

    const total = filtered.length;
    const start = (page - 1) * limit;
    const items = filtered.slice(start, start + limit);

    return {
      items,
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    };
  }
}
