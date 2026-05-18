import { z } from 'zod';

export const CheckInStatusSchema = z.enum(['NOT_STARTED', 'ON_TRACK', 'COMPLETED']);
export const UomTypeSchema = z.enum(['MIN', 'MAX', 'ZERO']);

export const QuarterlyUpdateSchema = z.object({
  goalId: z.string().uuid(),
  quarter: z.enum(['Q1', 'Q2', 'Q3', 'Q4']),
  employeeStatus: CheckInStatusSchema,
  achievementPercent: z.number().int().min(0).max(100),
  actualAchievement: z.number().min(0).optional(),
  keyResultUpdates: z
    .array(
      z.object({
        id: z.string().uuid(),
        currentValue: z.number().min(0),
      })
    )
    .optional(),
});

export const EmployeeCheckInSchema = z.object({
  quarter: z.enum(['Q1', 'Q2', 'Q3', 'Q4']),
  updates: z.array(
    z.object({
      goalId: z.string().uuid(),
      actualAchievement: z.number().min(0),
      currentStatus: CheckInStatusSchema,
      quarterlyPeriod: z.enum(['Q1', 'Q2', 'Q3', 'Q4']),
      uomType: UomTypeSchema,
    })
  ).min(1),
});

export const ManagerCheckInReviewSchema = z.object({
  progressUpdateId: z.string().uuid(),
  managerComment: z.string().trim().min(1, 'Check-in comment is required'),
});
