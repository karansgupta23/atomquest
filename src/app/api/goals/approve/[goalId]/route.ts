import { withAuth } from '@/server/middleware/auth';
import { GoalService } from '@/server/services/goal.service';
import { ReviewGoalSchema } from '@/server/validators/goal.validator';
import { successResponse, errorResponse } from '@/server/utils/apiResponse';
import { Role, User } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { NextResponse } from 'next/server';

const forbiddenTeamMemberResponse = () =>
  NextResponse.json(
    { error: "Forbidden: You are not authorized to review this team member's goals" },
    { status: 403 }
  );

export const POST = withAuth(async (
  req: Request,
  context: { params?: Promise<Record<string, string | string[]>> },
  user: User
) => {
  try {
    const { goalId } = await context.params!;
    if (typeof goalId !== 'string') {
      return errorResponse("Invalid goal id", "VALIDATION_ERROR", 400);
    }

    const body = await req.json().catch(() => ({})); 
    
    const parsed = ReviewGoalSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse(parsed.error.issues[0].message, "VALIDATION_ERROR", 400);
    }

    const targetGoal = await prisma.goal.findUnique({
      where: { id: goalId },
      select: {
        id: true,
        user: { select: { managerId: true } },
      },
    });

    if (!targetGoal) {
      return errorResponse("Goal not found", "NOT_FOUND", 404);
    }

    if (targetGoal.user.managerId !== user.id) {
      return forbiddenTeamMemberResponse();
    }
    
    const goal = await GoalService.approveGoal(user.id, goalId, parsed.data.managerComment);
    return successResponse(goal, "Goal approved successfully");
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to approve goal";
    return errorResponse(message, "WORKFLOW_ERROR", 400);
  }
}, [Role.MANAGER]);
