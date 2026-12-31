import { z } from 'zod';

export const updateProfileSchema = z.object({
  fullName: z.string().min(2).max(120).optional(),
  bio: z.string().max(600).optional(),
  idealPartner: z.string().max(400).optional(),
  avatarUrl: z.string().url().optional().or(z.literal('')),
  hobbies: z.array(z.string().max(40)).max(15).optional(),
  skills: z.array(z.string().max(40)).max(15).optional(),
  interestIds: z.array(z.string()).max(20).optional(),
  relationshipIntention: z.enum(['FRIENDSHIP', 'DATING', 'BOTH']).optional(),
  visibility: z.enum(['PUBLIC', 'UNIVERSITY_ONLY', 'CONNECTIONS_ONLY', 'HIDDEN']).optional(),
  showOnlineStatus: z.boolean().optional(),
  facultyId: z.string().optional(),
  departmentId: z.string().optional(),
  academicLevelId: z.string().optional(),
});

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
