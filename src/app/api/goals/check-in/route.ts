import { User } from '@prisma/client';
import { withAuth } from '@/server/middleware/auth';
import { ProgressService } from '@/server/services/progress.service';
import { EmployeeCheckInSchema } from '@/server/validators/progress.validator';
import { successResponse, errorResponse } from '@/server/utils/apiResponse';

export const POST = withAuth(async (req: Request, _context: unknown, user: User) => {
  try {
    const body = await req.json();
    const parsed = EmployeeCheckInSchema.safeParse(body);

    if (!parsed.success) {
      return errorResponse(parsed.error.issues[0].message, 'VALIDATION_ERROR', 400);
    }

    const hasMismatchedQuarter = parsed.data.updates.some(
      (update) => update.quarterlyPeriod !== parsed.data.quarter
    );

    if (hasMismatchedQuarter) {
      return errorResponse(
        'Each update quarterlyPeriod must match the submitted quarter',
        'VALIDATION_ERROR',
        400
      );
    }

    const updates = await ProgressService.submitEmployeeCheckIns(user.id, parsed.data);

    if (updates.length !== parsed.data.updates.length) {
      throw new Error('Check-in write was incomplete. No success response was sent.');
    }

    return successResponse(updates, 'Quarterly check-in submitted');
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to submit check-in';
    return errorResponse(message, 'WORKFLOW_ERROR', 400);
  }
});
