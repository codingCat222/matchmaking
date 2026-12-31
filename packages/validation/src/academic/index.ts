import { z } from 'zod';

export const createMaterialSchema = z.object({
  title: z.string().min(3).max(200),
  description: z.string().max(1000).optional(),
  universityId: z.string().min(1),
  facultyId: z.string().min(1),
  departmentId: z.string().min(1),
  academicLevelId: z.string().min(1),
  courseId: z.string().min(1),
  categoryId: z.string().min(1),
  fileUrl: z.string().min(1),
  fileType: z.string().default('application/pdf'),
  fileSizeBytes: z.number().int().positive().optional(),
});

export type CreateMaterialInput = z.infer<typeof createMaterialSchema>;
