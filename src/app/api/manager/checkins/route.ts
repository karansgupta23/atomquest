import { Role, User } from '@prisma/client';
import { withAuth } from '@/server/middleware/auth';
import { ProgressService } from '@/server/services/progress.service';
import { ManagerCheckInReviewSchema } from '@/server/validators/progress.validator';
import { successResponse, errorResponse } from '@/server/utils/apiResponse';

export const GET = withAuth(async (_req: Request, _context: unknown, user: User) => {
  try {
    const checkIns = await ProgressService.getTeamCheckIns(user.id);
    return successResponse(checkIns, 'Team check-ins retrieved');
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to load check-ins';
    return errorResponse(message, 'SERVER_ERROR', 500);
  }
}, [Role.MANAGER]);

export const POST = withAuth(async (req: Request, _context: unknown, user: User) => {
  try {
    const body = await req.json().catch(() => ({}));
    const parsed = ManagerCheckInReviewSchema.safeParse(body);

    if (!parsed.success) {
      return errorResponse(parsed.error.issues[0].message, 'VALIDATION_ERROR', 400);
    }

    const reviewed = await ProgressService.reviewTeamCheckIn(user.id, parsed.data);
    return successResponse(reviewed, 'Check-in reviewed and locked');
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to review check-in';
    return errorResponse(message, 'WORKFLOW_ERROR', 400);
  }
}, [Role.MANAGER]);
