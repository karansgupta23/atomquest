import { withAuth } from '@/server/middleware/auth';
import { ProgressService } from '@/server/services/progress.service';
import { QuarterlyUpdateSchema } from '@/server/validators/progress.validator';
import { successResponse, errorResponse } from '@/server/utils/apiResponse';

export const POST = withAuth(async (req: Request, _context: unknown, user) => {
  try {
    const body = await req.json();
    const parsed = QuarterlyUpdateSchema.safeParse(body);

    if (!parsed.success) {
      return errorResponse(parsed.error.issues[0].message, 'VALIDATION_ERROR', 400);
    }

    const update = await ProgressService.logQuarterlyUpdate(user.id, parsed.data);
    return successResponse(update, 'Quarterly update saved');
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to save quarterly update';
    return errorResponse(message, 'SERVER_ERROR', 500);
  }
});
