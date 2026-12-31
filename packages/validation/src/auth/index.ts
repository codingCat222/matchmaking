import { z } from 'zod';

export const registerSchema = z.object({
  fullName: z.string().min(2, 'Full name must be at least 2 characters').max(120),
  email: z.string().email('Enter a valid email address').toLowerCase(),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(100),
  gender: z.enum(['MALE', 'FEMALE', 'NON_BINARY', 'PREFER_NOT_TO_SAY']),
  dateOfBirth: z.string().refine((val) => !Number.isNaN(Date.parse(val)), {
    message: 'Enter a valid date of birth',
  }),
  universityId: z.string().min(1, 'University is required'),
  facultyId: z.string().min(1, 'Faculty is required'),
  departmentId: z.string().min(1, 'Department is required'),
  academicLevelId: z.string().min(1, 'Academic level is required'),
  matricNumber: z.string().max(40).optional(),
  relationshipIntention: z.enum(['FRIENDSHIP', 'DATING', 'BOTH']).default('FRIENDSHIP'),
});

export const loginSchema = z.object({
  email: z.string().email('Enter a valid email address').toLowerCase(),
  password: z.string().min(1, 'Password is required'),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8).max(100),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
