import { Injectable } from '@nestjs/common';
import { RelationshipIntention } from '@prisma/client';
import { calculateAge } from '../../common/utils/age.util';
import { PrismaService } from '../../database/prisma.service';

export interface MatchmakingWeights {
  sharedInterests: number;
  connectionIntentions: number;
  ageCompatibility: number;
  academicLevel: number;
  departmentFaculty: number;
  otherPreferences: number;
}

const DEFAULT_WEIGHTS: MatchmakingWeights = {
  sharedInterests: 0.25,
  connectionIntentions: 0.25,
  ageCompatibility: 0.2,
  academicLevel: 0.1,
  departmentFaculty: 0.1,
  otherPreferences: 0.1,
};

@Injectable()
export class CompatibilityService {
  constructor(private readonly prisma: PrismaService) {}

  async getWeights(): Promise<MatchmakingWeights> {
    const setting = await this.prisma.platformSetting.findUnique({
      where: { key: 'matchmaking_weights' },
    });
    if (setting && typeof setting.value === 'object' && setting.value !== null) {
      return { ...DEFAULT_WEIGHTS, ...(setting.value as Partial<MatchmakingWeights>) };
    }
    return DEFAULT_WEIGHTS;
  }

  compute(
    source: {
      age: number;
      departmentId: string;
      facultyId: string;
      academicLevel: number;
      intention: RelationshipIntention;
      interests: string[];
      skills: string[];
      minAge: number;
      maxAge: number;
      preferSameDepartment: boolean;
      preferSameFaculty: boolean;
      preferredLevelIds: string[];
    },
    candidate: {
      age: number;
      departmentId: string;
      facultyId: string;
      academicLevelId: string;
      academicLevel: number;
      intention: RelationshipIntention;
      interests: string[];
      skills: string[];
      isVerified: boolean;
    },
    weights: MatchmakingWeights,
  ) {
    // 1. Shared interests (Jaccard + shared count boost)
    const srcSet = new Set(source.interests.map((i) => i.toLowerCase()));
    const sharedInterestNames = candidate.interests.filter((i) => srcSet.has(i.toLowerCase()));
    const unionSize = new Set([
      ...source.interests.map((i) => i.toLowerCase()),
      ...candidate.interests.map((i) => i.toLowerCase()),
    ]).size;
    const interestRatio = unionSize === 0 ? 0.5 : sharedInterestNames.length / Math.max(1, Math.min(source.interests.length, candidate.interests.length));
    const sharedInterestsScore = Math.min(1, interestRatio) * 100;

    // 2. Connection intentions
    let intentionScore = 40;
    if (source.intention === candidate.intention) {
      intentionScore = 100;
    } else if (
      source.intention === RelationshipIntention.BOTH ||
      candidate.intention === RelationshipIntention.BOTH
    ) {
      intentionScore = 88;
    }

    // 3. Age compatibility
    let ageScore = 100;
    if (candidate.age < source.minAge || candidate.age > source.maxAge) {
      const distance =
        candidate.age < source.minAge
          ? source.minAge - candidate.age
          : candidate.age - source.maxAge;
      ageScore = Math.max(20, 100 - distance * 15);
    } else {
      const diff = Math.abs(source.age - candidate.age);
      ageScore = Math.max(70, 100 - diff * 5);
    }

    // 4. Academic level compatibility
    let levelScore = 75;
    if (source.preferredLevelIds.length > 0) {
      levelScore = source.preferredLevelIds.includes(candidate.academicLevelId) ? 100 : 50;
    } else {
      const levelDiff = Math.abs(source.academicLevel - candidate.academicLevel) / 100;
      levelScore = Math.max(60, 100 - levelDiff * 10);
    }

    // 5. Department / Faculty compatibility
    let deptFacultyScore = 70;
    if (candidate.departmentId === source.departmentId) {
      deptFacultyScore = source.preferSameDepartment ? 100 : 90;
    } else if (candidate.facultyId === source.facultyId) {
      deptFacultyScore = source.preferSameFaculty ? 95 : 85;
    } else {
      deptFacultyScore = source.preferSameDepartment ? 50 : 75;
    }

    // 6. Other preferences (shared skills + verified bonus)
    const skillOverlap = candidate.skills.filter((sk) =>
      source.skills.map((s) => s.toLowerCase()).includes(sk.toLowerCase()),
    ).length;
    const otherPreferencesScore = Math.min(
      100,
      65 + (candidate.isVerified ? 20 : 0) + Math.min(15, skillOverlap * 8),
    );

    const totalScore = Math.round(
      sharedInterestsScore * weights.sharedInterests +
        intentionScore * weights.connectionIntentions +
        ageScore * weights.ageCompatibility +
        levelScore * weights.academicLevel +
        deptFacultyScore * weights.departmentFaculty +
        otherPreferencesScore * weights.otherPreferences,
    );

    return {
      sharedInterests: Math.round(sharedInterestsScore),
      connectionIntentions: Math.round(intentionScore),
      ageCompatibility: Math.round(ageScore),
      academicLevel: Math.round(levelScore),
      departmentFaculty: Math.round(deptFacultyScore),
      otherPreferences: Math.round(otherPreferencesScore),
      totalScore: Math.min(100, Math.max(1, totalScore)),
      sharedInterestNames,
    };
  }

  getAge(dob: Date) {
    return calculateAge(dob);
  }
}
