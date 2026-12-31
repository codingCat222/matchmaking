import { z } from 'zod';

export const updateMatchPreferencesSchema = z.object({
  isEnabled: z.boolean().optional(),
  intention: z.enum(['FRIENDSHIP', 'DATING', 'BOTH']).optional(),
  preferredGenders: z
    .array(z.enum(['MALE', 'FEMALE', 'NON_BINARY', 'PREFER_NOT_TO_SAY']))
    .optional(),
  minAge: z.number().int().min(18).max(60).optional(),
  maxAge: z.number().int().min(18).max(60).optional(),
  preferredLevelIds: z.array(z.string()).optional(),
  preferSameDepartment: z.boolean().optional(),
  preferSameFaculty: z.boolean().optional(),
  personalityTraits: z.record(z.string(), z.string()).optional(),
});

export const swipeActionSchema = z.object({
  targetUserId: z.string().min(1),
  action: z.enum(['LIKE', 'PASS']),
});

export type UpdateMatchPreferencesInput = z.infer<typeof updateMatchPreferencesSchema>;
export type SwipeActionInput = z.infer<typeof swipeActionSchema>;
