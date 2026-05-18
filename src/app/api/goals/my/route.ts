import { withAuth } from '@/server/middleware/auth';
import { GoalService } from '@/server/services/goal.service';
import { successResponse, errorResponse } from '@/server/utils/apiResponse';

export const GET = withAuth(async (req: Request, context: any, user: any) => {
  try {
    const goals = await GoalService.getMyGoals(user.id);
    return successResponse(goals, "Retrieved user goals");
  } catch (error: any) {
    return errorResponse(error.message, "SERVER_ERROR", 500);
  }
});
