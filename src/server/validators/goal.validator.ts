import { z } from 'zod';

export const KeyResultSchema = z.object({
  title: z.string().min(2),
  targetValue: z.number().min(0.1),
  unit: z.string().min(1)
});

export const CreateGoalSchema = z.object({
  title: z.string().min(5),
  description: z.string().optional(),
  weightage: z.number().min(10).max(100),
  cycle: z.string().min(1),
  keyResults: z.array(KeyResultSchema).optional()
});

export const SubmitGoalSchema = z.object({}).optional();

export const ReviewGoalSchema = z.object({
  managerComment: z.string().optional()
});

export const UpdateGoalReviewSchema = z.object({
  weightage: z.number().min(10).max(100).optional(),
  keyResults: z.array(z.object({
    id: z.string().uuid(),
    targetValue: z.number().min(0.1),
  })).optional(),
});

export const UpdateDraftGoalSchema = z.object({
  title: z.string().min(5),
  weightage: z.number().min(10).max(100),
  keyResults: z.array(z.object({
    id: z.string().uuid(),
    targetValue: z.number().min(0.1),
  })).optional(),
});
