import { prisma } from '@/lib/prisma';
import { GoalStatus } from '@prisma/client';
import type { UomType } from '@prisma/client';
import { auditLog } from './audit.service';
import { createNotification } from './notification.service';

interface CreateGoalInput {
  title: string;
  description?: string;
  weightage: number;
  cycle: string;
  keyResults?: {
    title: string;
    targetValue: number;
    unit: string;
  }[];
}

export class GoalService {
  static computeAutomatedProgressScore(
    uomType: UomType | 'MIN' | 'MAX' | 'ZERO',
    target: number,
    achievement: number
  ): number {
    if (uomType === 'ZERO') {
      return achievement === 0 ? 100 : 0;
    }

    if (target <= 0) return 0;

    if (uomType === 'MIN') {
      return Math.max(0, (achievement / target) * 100);
    }

    if (achievement <= 0) return 0;
    return Math.max(0, (target / achievement) * 100);
  }

  static async createGoal(userId: string, data: CreateGoalInput) {
    return await prisma.$transaction(async (tx) => {
      const goal = await tx.goal.create({
        data: {
          title: data.title,
          description: data.description,
          weightage: data.weightage,
          cycle: data.cycle,
          userId,
          status: GoalStatus.DRAFT,
          keyResults: data.keyResults ? {
            create: data.keyResults
          } : undefined
        },
        include: { keyResults: true }
      });

      await auditLog(tx, goal.id, "GOAL", "CREATED", userId, { title: goal.title });
      return goal;
    });
  }

  static async submitForApproval(userId: string, goalId: string) {
    return await prisma.$transaction(async (tx) => {
      const goal = await tx.goal.findUnique({ where: { id: goalId }, include: { user: true } });

      if (!goal) throw new Error("Goal not found");
      if (goal.userId !== userId) throw new Error("Unauthorized to submit this goal");
      if (goal.status !== GoalStatus.DRAFT) throw new Error("Only DRAFT goals can be submitted");

      // Calculate total weightage for the cycle to enforce 100 max
      const cycleGoals = await tx.goal.findMany({
        where: { userId, cycle: goal.cycle, status: { not: GoalStatus.CANCELLED } }
      });
      const totalWeight = cycleGoals.reduce((sum, g) => sum + g.weightage, 0);
      if (totalWeight > 100) throw new Error(`Total weightage for cycle ${goal.cycle} exceeds 100%`);

      const updated = await tx.goal.update({
        where: { id: goalId },
        data: { status: GoalStatus.PENDING_APPROVAL }
      });

      await auditLog(tx, goal.id, "GOAL", "SUBMITTED_FOR_APPROVAL", userId, null);

      if (goal.user.managerId) {
        await createNotification(tx, goal.user.managerId, "Approval Required", `Goal '${goal.title}' submitted for approval by ${goal.user.fullName}.`, "APPROVAL_REQUIRED", `/manager`);
      }
      return updated;
    });
  }

  static async submitDraftGoalsForApproval(userId: string) {
    return await prisma.$transaction(async (tx) => {
      const user = await tx.user.findUnique({ where: { id: userId } });
      if (!user) throw new Error("User not found");
      if (!user.managerId) throw new Error("Assign a reporting manager before submitting goals");

      const draftGoals = await tx.goal.findMany({
        where: { userId, status: GoalStatus.DRAFT, deletedAt: null },
        include: { keyResults: true },
        orderBy: { createdAt: 'asc' },
      });

      if (draftGoals.length === 0) throw new Error("No draft goals to submit");
      if (draftGoals.length > 8) throw new Error("You can submit a maximum of 8 goals");

      const underWeightedGoal = draftGoals.find((goal) => goal.weightage < 10);
      if (underWeightedGoal) {
        throw new Error(`Goal '${underWeightedGoal.title}' must have at least 10% weightage`);
      }

      const totalWeight = draftGoals.reduce((sum, goal) => sum + goal.weightage, 0);
      if (totalWeight !== 100) {
        throw new Error(`Total draft goal weightage must equal exactly 100%. Current total is ${totalWeight}%`);
      }

      await tx.goal.updateMany({
        where: { userId, status: GoalStatus.DRAFT, deletedAt: null },
        data: { status: GoalStatus.PENDING_APPROVAL },
      });

      await Promise.all(
        draftGoals.map((goal) =>
          auditLog(tx, goal.id, "GOAL", "SUBMITTED_FOR_APPROVAL", userId, null)
        )
      );

      await createNotification(
        tx,
        user.managerId,
        "Goal Sheet Submitted",
        `${user.fullName} submitted ${draftGoals.length} goals for approval.`,
        "APPROVAL_REQUIRED",
        "/manager"
      );

      return draftGoals.map((goal) => ({ ...goal, status: GoalStatus.PENDING_APPROVAL }));
    });
  }

  static async updatePendingGoalForReview(
    managerId: string,
    goalId: string,
    data: { weightage?: number; keyResults?: { id: string; targetValue: number }[] }
  ) {
    return await prisma.$transaction(async (tx) => {
      const goal = await tx.goal.findUnique({
        where: { id: goalId },
        include: { user: true, keyResults: true },
      });

      if (!goal) throw new Error("Goal not found");
      if (goal.user.managerId !== managerId) throw new Error("Only the user's manager can edit this goal");
      if (goal.status !== GoalStatus.PENDING_APPROVAL) throw new Error("Only pending goals can be edited during review");
      if (goal.isLocked) throw new Error("Locked goals cannot be edited");

      if (data.keyResults?.length) {
        const keyResultIds = new Set(goal.keyResults.map((kr) => kr.id));
        const hasForeignKeyResult = data.keyResults.some((kr) => !keyResultIds.has(kr.id));
        if (hasForeignKeyResult) throw new Error("Invalid key result for this goal");
      }

      if (typeof data.weightage === 'number') {
        await tx.goal.update({
          where: { id: goalId },
          data: { weightage: data.weightage },
        });
      }

      if (data.keyResults?.length) {
        await Promise.all(
          data.keyResults.map((kr) =>
            tx.keyResult.update({
              where: { id: kr.id },
              data: { targetValue: kr.targetValue },
            })
          )
        );
      }

      const updated = await tx.goal.findUnique({
        where: { id: goalId },
        include: { keyResults: true, progressUpdates: true, user: true },
      });

      await auditLog(tx, goal.id, "GOAL", "MANAGER_REVIEW_EDIT", managerId, {
        weightage: data.weightage,
        keyResults: data.keyResults?.map((kr) => kr.id),
      });

      return updated;
    });
  }

  static async updateDraftGoal(
    userId: string,
    goalId: string,
    data: { title: string; weightage: number; keyResults?: { id: string; targetValue: number }[] }
  ) {
    return await prisma.$transaction(async (tx) => {
      const goal = await tx.goal.findUnique({
        where: { id: goalId },
        include: { keyResults: true },
      });

      if (!goal) throw new Error("Goal not found");
      if (goal.userId !== userId) throw new Error("Unauthorized to edit this goal");
      if (goal.status !== GoalStatus.DRAFT) throw new Error("Only DRAFT goals can be edited");

      if (data.keyResults?.length) {
        const keyResultIds = new Set(goal.keyResults.map((kr) => kr.id));
        const hasForeignKeyResult = data.keyResults.some((kr) => !keyResultIds.has(kr.id));
        if (hasForeignKeyResult) throw new Error("Invalid key result for this goal");
      }

      await tx.goal.update({
        where: { id: goalId },
        data: {
          title: data.title,
          weightage: data.weightage,
        },
      });

      if (data.keyResults?.length) {
        await Promise.all(
          data.keyResults.map((kr) =>
            tx.keyResult.update({
              where: { id: kr.id },
              data: { targetValue: kr.targetValue },
            })
          )
        );
      }

      const updated = await tx.goal.findUnique({
        where: { id: goalId },
        include: { keyResults: true, progressUpdates: true },
      });

      await auditLog(tx, goal.id, "GOAL", "DRAFT_UPDATED", userId, {
        title: data.title,
        weightage: data.weightage,
        keyResults: data.keyResults?.map((kr) => kr.id),
      });

      return updated;
    });
  }

  static async deleteDraftGoal(userId: string, goalId: string) {
    return await prisma.$transaction(async (tx) => {
      const goal = await tx.goal.findUnique({ where: { id: goalId } });

      if (!goal) throw new Error("Goal not found");
      if (goal.userId !== userId) throw new Error("Unauthorized to delete this goal");
      if (goal.status !== GoalStatus.DRAFT) throw new Error("Only DRAFT goals can be deleted");

      await auditLog(tx, goal.id, "GOAL", "DRAFT_DELETED", userId, { title: goal.title });

      return await tx.goal.delete({ where: { id: goalId } });
    });
  }

  static async approveGoal(managerId: string, goalId: string, comment?: string) {
    return await prisma.$transaction(async (tx) => {
      const goal = await tx.goal.findUnique({ where: { id: goalId }, include: { user: true } });

      if (!goal) throw new Error("Goal not found");
      if (goal.user.managerId !== managerId) throw new Error("Only the user's manager can approve this goal");
      if (goal.status !== GoalStatus.PENDING_APPROVAL) throw new Error("Goal is not pending approval");

      const updated = await tx.goal.update({
        where: { id: goalId },
        data: { status: GoalStatus.ACTIVE, isLocked: true }
      });

      await auditLog(tx, goal.id, "GOAL", "APPROVED", managerId, { comment });
      await createNotification(tx, goal.userId, "Goal Approved", `Your goal '${goal.title}' has been approved and is now active.`, "GOAL_APPROVED", `/dashboard/goals/${goal.id}`);

      return updated;
    });
  }

  static async rejectGoal(managerId: string, goalId: string, comment?: string) {
    return await prisma.$transaction(async (tx) => {
      const goal = await tx.goal.findUnique({ where: { id: goalId }, include: { user: true } });

      if (!goal) throw new Error("Goal not found");
      if (goal.user.managerId !== managerId) throw new Error("Only the user's manager can reject this goal");
      if (goal.status !== GoalStatus.PENDING_APPROVAL) throw new Error("Goal is not pending approval");

      const updated = await tx.goal.update({
        where: { id: goalId },
        data: { status: GoalStatus.DRAFT }
      });

      await auditLog(tx, goal.id, "GOAL", "REJECTED", managerId, { comment });
      await createNotification(tx, goal.userId, "Goal Rejected", `Your goal '${goal.title}' requires revisions.`, "GOAL_REJECTED", `/dashboard/goals/${goal.id}`);

      return updated;
    });
  }

  static async getMyGoals(userId: string) {
    return await prisma.goal.findMany({
      where: { userId, deletedAt: null },
      include: {
        keyResults: true,
        progressUpdates: { orderBy: { updatedAt: 'desc' } },
      },
      orderBy: { createdAt: 'desc' }
    });
  }
}
