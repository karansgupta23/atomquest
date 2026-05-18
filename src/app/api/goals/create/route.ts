import { withAuth } from '@/server/middleware/auth';
import { GoalService } from '@/server/services/goal.service';
import { CreateGoalSchema } from '@/server/validators/goal.validator';
import { successResponse, errorResponse } from '@/server/utils/apiResponse';

export const POST = withAuth(async (req: Request, context: any, user: any) => {
  try {
    const body = await req.json();
    
    const parsed = CreateGoalSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse(parsed.error.issues[0].message, "VALIDATION_ERROR", 400);
    }
    
    const goal = await GoalService.createGoal(user.id, parsed.data);
    return successResponse(goal, "Goal created successfully");
  } catch (error: any) {
    return errorResponse(error.message, "SERVER_ERROR", 500);
  }
});
