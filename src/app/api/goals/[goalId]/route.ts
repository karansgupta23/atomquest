import { withAuth } from '@/server/middleware/auth';
import { prisma } from '@/lib/prisma';
import { successResponse, errorResponse } from '@/server/utils/apiResponse';
import { Role, User } from '@prisma/client';
import { UpdateDraftGoalSchema, UpdateGoalReviewSchema } from '@/server/validators/goal.validator';
import { GoalService } from '@/server/services/goal.service';
import { NextResponse } from 'next/server';

const forbiddenTeamMemberResponse = () =>
  NextResponse.json(
    { error: "Forbidden: You are not authorized to review this team member's goals" },
    { status: 403 }
  );

async function assertManagerCanReviewGoal(goalId: string, managerId: string) {
  const targetGoal = await prisma.goal.findUnique({
    where: { id: goalId },
    select: {
      id: true,
      user: { select: { managerId: true } },
    },
  });

  if (!targetGoal) {
    return { allowed: false as const, missing: true as const };
  }

  if (targetGoal.user.managerId !== managerId) {
    return { allowed: false as const, missing: false as const };
  }

  return { allowed: true as const, missing: false as const };
}

export const GET = withAuth(async (
  req: Request,
  context: { params: Promise<{ goalId: string }> },
  user: User
) => {
  try {
    const { goalId } = await context.params;

    const goal = await prisma.goal.findUnique({
      where: { id: goalId },
      include: {
        user: { select: { managerId: true } },
        keyResults: true,
        progressUpdates: true,
        comments: {
          include: { author: true },
          orderBy: { createdAt: 'desc' }
        }
      }
    });

    if (!goal) {
      return errorResponse("Goal not found", "NOT_FOUND", 404);
    }

    if (user.role !== 'ADMIN' && goal.userId !== user.id) {
      if (user.role === 'MANAGER') {
        if (goal.user.managerId !== user.id) {
          return forbiddenTeamMemberResponse();
        }
      } else {
        return errorResponse("Forbidden", "FORBIDDEN", 403);
      }
    }

    return successResponse(goal, "Goal retrieved");
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to retrieve goal";
    return errorResponse(message, "SERVER_ERROR", 500);
  }
});

export const PATCH = withAuth(async (
  req: Request,
  context: { params: Promise<{ goalId: string }> },
  user: User
) => {
  try {
    const { goalId } = await context.params;
    const body = await req.json().catch(() => ({}));
    const targetGoal = await prisma.goal.findUnique({
      where: { id: goalId },
      select: { userId: true, status: true },
    });

    if (!targetGoal) {
      return errorResponse("Goal not found", "NOT_FOUND", 404);
    }

    if (targetGoal.userId === user.id && targetGoal.status === 'DRAFT') {
      const parsed = UpdateDraftGoalSchema.safeParse(body);
      if (!parsed.success) {
        return errorResponse(parsed.error.issues[0].message, "VALIDATION_ERROR", 400);
      }

      const goal = await GoalService.updateDraftGoal(user.id, goalId, parsed.data);
      return successResponse(goal, "Draft goal updated");
    }

    if (user.role === Role.MANAGER) {
      const parsed = UpdateGoalReviewSchema.safeParse(body);
      if (!parsed.success) {
        return errorResponse(parsed.error.issues[0].message, "VALIDATION_ERROR", 400);
      }

      const relationshipGuard = await assertManagerCanReviewGoal(goalId, user.id);
      if (relationshipGuard.missing) {
        return errorResponse("Goal not found", "NOT_FOUND", 404);
      }
      if (!relationshipGuard.allowed) {
        return forbiddenTeamMemberResponse();
      }

      const goal = await GoalService.updatePendingGoalForReview(user.id, goalId, parsed.data);
      return successResponse(goal, "Goal updated for review");
    }

    return errorResponse("Only DRAFT goals can be edited", "FORBIDDEN", 403);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to update goal";
    return errorResponse(message, "WORKFLOW_ERROR", 400);
  }
}, [Role.EMPLOYEE, Role.MANAGER]);

export const DELETE = withAuth(async (
  _req: Request,
  context: { params: Promise<{ goalId: string }> },
  user: User
) => {
  try {
    const { goalId } = await context.params;
    const deleted = await GoalService.deleteDraftGoal(user.id, goalId);
    return successResponse(deleted, "Draft goal deleted");
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to delete goal";
    return errorResponse(message, "WORKFLOW_ERROR", 400);
  }
}, [Role.EMPLOYEE, Role.MANAGER]);
