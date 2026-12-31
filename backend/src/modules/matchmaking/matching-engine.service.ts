import { Injectable } from '@nestjs/common';
import {
  AccountStatus,
  ProfileVisibility,
  RelationshipIntention,
} from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { CompatibilityService } from './compatibility.service';

@Injectable()
export class MatchingEngineService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly compatibilityService: CompatibilityService,
  ) {}

  async generateRecommendations(userId: string, mode?: RelationshipIntention) {
    const me = await this.prisma.user.findUnique({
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
        userInterests: { include: { interest: true } },
        matchPreference: true,
      },
    });

    if (!me?.profile) return [];

    const myAge = this.compatibilityService.getAge(me.profile.dateOfBirth);
    const activeIntention = mode ?? me.matchPreference?.intention ?? me.profile.relationshipIntention;

    // Enforce 18+ for dating matchmaking (SRS 6.5)
    if (
      myAge < 18 &&
      (activeIntention === RelationshipIntention.DATING ||
        activeIntention === RelationshipIntention.BOTH)
    ) {
      return [];
    }

    const [blocks, swipes, matches, weights] = await Promise.all([
      this.prisma.block.findMany({
        where: { OR: [{ blockerId: userId }, { blockedId: userId }] },
      }),
      this.prisma.like.findMany({
        where: { fromUserId: userId },
        select: { toUserId: true },
      }),
      this.prisma.match.findMany({
        where: {
          isActive: true,
          OR: [{ userOneId: userId }, { userTwoId: userId }],
        },
      }),
      this.compatibilityService.getWeights(),
    ]);

    const excluded = new Set<string>([userId]);
    blocks.forEach((b) => {
      excluded.add(b.blockerId);
      excluded.add(b.blockedId);
    });
    swipes.forEach((s) => excluded.add(s.toUserId));
    matches.forEach((m) => {
      excluded.add(m.userOneId);
      excluded.add(m.userTwoId);
    });

    const preferredGenders =
      me.matchPreference?.preferredGenders && me.matchPreference.preferredGenders.length > 0
        ? me.matchPreference.preferredGenders
        : me.profile.gender === 'MALE'
          ? ['FEMALE' as const]
          : me.profile.gender === 'FEMALE'
            ? ['MALE' as const]
            : [];

    const candidates = await this.prisma.user.findMany({
      where: {
        id: { notIn: Array.from(excluded) },
        status: AccountStatus.ACTIVE,
        profile: {
          is: {
            visibility: { not: ProfileVisibility.HIDDEN },
            ...(preferredGenders.length > 0 && activeIntention !== RelationshipIntention.FRIENDSHIP
              ? { gender: { in: preferredGenders } }
              : {}),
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
        userInterests: { include: { interest: true } },
        matchPreference: true,
      },
    });

    const myInterests = me.userInterests.map((ui) => ui.interest.name);
    const ranked = candidates
      .map((cand) => {
        if (!cand.profile) return null;
        const candAge = this.compatibilityService.getAge(cand.profile.dateOfBirth);
        if (activeIntention === RelationshipIntention.DATING && candAge < 18) {
          return null;
        }
        const candInterests = cand.userInterests.map((ui) => ui.interest.name);
        const breakdown = this.compatibilityService.compute(
          {
            age: myAge,
            departmentId: me.profile!.departmentId,
            facultyId: me.profile!.facultyId,
            academicLevel: me.profile!.academicLevel.levelNumber,
            intention: activeIntention,
            interests: myInterests,
            skills: me.profile!.skills,
            minAge: me.matchPreference?.minAge ?? 18,
            maxAge: me.matchPreference?.maxAge ?? 30,
            preferSameDepartment: me.matchPreference?.preferSameDepartment ?? false,
            preferSameFaculty: me.matchPreference?.preferSameFaculty ?? false,
            preferredLevelIds: me.matchPreference?.preferredLevelIds ?? [],
          },
          {
            age: candAge,
            departmentId: cand.profile.departmentId,
            facultyId: cand.profile.facultyId,
            academicLevelId: cand.profile.academicLevelId,
            academicLevel: cand.profile.academicLevel.levelNumber,
            intention: cand.profile.relationshipIntention,
            interests: candInterests,
            skills: cand.profile.skills,
            isVerified: cand.isStudentVerified,
          },
          weights,
        );

        return {
          id: `${userId}_${cand.id}`,
          compatibilityScore: breakdown.totalScore,
          breakdown,
          student: {
            userId: cand.id,
            fullName: cand.fullName,
            age: candAge,
            gender: cand.profile.gender,
            avatarUrl: cand.profile.avatarUrl,
            bio: cand.profile.bio,
            idealPartner: cand.profile.idealPartner,
            universityName: cand.profile.university.shortName,
            facultyName: cand.profile.faculty.name,
            departmentName: cand.profile.department.name,
            departmentCode: cand.profile.department.code,
            academicLevel: cand.profile.academicLevel.levelNumber,
            academicLevelLabel: cand.profile.academicLevel.label,
            intention: cand.profile.relationshipIntention,
            isVerified: cand.isStudentVerified,
            isOnline: cand.profile.showOnlineStatus ? cand.isOnline : false,
            interests: candInterests,
            skills: cand.profile.skills,
            visibility: cand.profile.visibility,
          },
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)
      .sort((a, b) => b.compatibilityScore - a.compatibilityScore);

    // Persist top recommendations for analytics / daily picks
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
    await Promise.all(
      ranked.slice(0, 10).map((rec, idx) =>
        this.prisma.matchRecommendation.upsert({
          where: {
            userId_recommendedUserId: {
              userId,
              recommendedUserId: rec.student.userId,
            },
          },
          update: {
            compatibilityScore: rec.compatibilityScore,
            scoreBreakdown: rec.breakdown as any,
            isDailyPick: idx < 3,
            generatedAt: new Date(),
            expiresAt,
          },
          create: {
            userId,
            recommendedUserId: rec.student.userId,
            compatibilityScore: rec.compatibilityScore,
            scoreBreakdown: rec.breakdown as any,
            isDailyPick: idx < 3,
            expiresAt,
          },
        }),
      ),
    );

    return ranked;
  }
}
