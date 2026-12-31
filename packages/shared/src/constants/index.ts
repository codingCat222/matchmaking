export const DEFAULT_MATCHMAKING_WEIGHTS = {
  sharedInterests: 0.25,
  connectionIntentions: 0.25,
  ageCompatibility: 0.2,
  academicLevel: 0.1,
  departmentFaculty: 0.1,
  otherPreferences: 0.1,
} as const;

export const MINIMUM_DATING_AGE = 18;

export const DEFAULT_ACADEMIC_LEVELS = [100, 200, 300, 400, 500, 600] as const;

export const UNIOSUN_EMAIL_DOMAINS = ['uniosun.edu.ng', 'students.uniosun.edu.ng'] as const;
