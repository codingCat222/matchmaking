import {
  AccountStatus,
  Gender,
  ProfileVisibility,
  RelationshipIntention,
  UserRole,
} from '../enums';

export interface AuthUserSummary {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  status: AccountStatus;
  isEmailVerified: boolean;
  isStudentVerified: boolean;
  avatarUrl?: string | null;
}

export interface StudentCardDto {
  userId: string;
  fullName: string;
  age: number | null;
  gender: Gender;
  avatarUrl: string | null;
  bio: string | null;
  universityName: string;
  facultyName: string;
  departmentName: string;
  academicLevel: number;
  intention: RelationshipIntention;
  isVerified: boolean;
  isOnline: boolean;
  interests: string[];
  skills: string[];
  visibility: ProfileVisibility;
}

export interface CompatibilityBreakdown {
  sharedInterests: number;
  connectionIntentions: number;
  ageCompatibility: number;
  academicLevel: number;
  departmentFaculty: number;
  otherPreferences: number;
  totalScore: number;
  sharedInterestNames: string[];
}

export interface MatchRecommendationDto {
  id: string;
  student: StudentCardDto;
  compatibilityScore: number;
  breakdown: CompatibilityBreakdown;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}
