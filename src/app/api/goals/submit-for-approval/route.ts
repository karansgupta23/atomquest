import { withAuth } from '@/server/middleware/auth';
import { GoalService } from '@/server/services/goal.service';
import { SubmitGoalSchema } from '@/server/validators/goal.validator';
import { successResponse, errorResponse } from '@/server/utils/apiResponse';
import { User } from '@prisma/client';

export const POST = withAuth(async (req: Request, _context: unknown, user: User) => {
  try {
    const body = await req.json().catch(() => ({}));
    
    const parsed = SubmitGoalSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse(parsed.error.issues[0].message, "VALIDATION_ERROR", 400);
    }
    
    const goals = await GoalService.submitDraftGoalsForApproval(user.id);
    return successResponse(goals, "Goal sheet submitted for approval");
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to submit goals";
    return errorResponse(message, "WORKFLOW_ERROR", 400);
  }
});
