import { CurrentStatus, GoalStatus, Quarter, UomType } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { auditLog } from './audit.service';
import { GoalService } from './goal.service';

export class ProgressService {
  static async submitEmployeeCheckIns(
    userId: string,
    data: {
      quarter: Quarter;
      updates: {
        goalId: string;
        actualAchievement: number;
        currentStatus: CurrentStatus;
        quarterlyPeriod: Quarter;
        uomType: UomType;
      }[];
    }
  ) {
    return await prisma.$transaction(async (tx) => {
      const updatePromises = data.updates.map(async (update) => {
        const goal = await tx.goal.findUnique({
          where: { id: update.goalId },
          include: { keyResults: { orderBy: { createdAt: 'asc' }, take: 1 } },
        });

        if (!goal) throw new Error(`Goal ${update.goalId} not found`);
        if (goal.userId !== userId) throw new Error('Unauthorized to update this goal');
        if (goal.status !== GoalStatus.ACTIVE) {
          throw new Error('Only ACTIVE goals accept quarterly check-ins');
        }

        const actualAchievement = parseFloat(String(update.actualAchievement));
        const primaryKeyResult = goal.keyResults[0];
        const target = primaryKeyResult?.targetValue ?? 100;
        const uomType = primaryKeyResult?.uomType ?? update.uomType;
        const achievementPercent = Math.round(
          GoalService.computeAutomatedProgressScore(uomType, target, actualAchievement)
        );

        const quarterlyPeriod = update.quarterlyPeriod;

        const existing = await tx.progressUpdate.findFirst({
          where: { goalId: goal.id, quarter: quarterlyPeriod },
        });

        const progressUpdate = existing
          ? await tx.progressUpdate.update({
              where: { id: existing.id },
              data: {
                achievementPercent,
                actualAchievement,
                currentStatus: update.currentStatus,
                isLocked: false,
                managerComment: null,
                reviewedAt: null,
              },
            })
          : await tx.progressUpdate.create({
              data: {
                goalId: goal.id,
                quarter: quarterlyPeriod,
                achievementPercent,
                actualAchievement,
                currentStatus: update.currentStatus,
              },
            });

        await tx.goal.update({
          where: { id: goal.id },
          data: {
            actualAchievement,
            currentStatus: update.currentStatus,
            quarterlyPeriod,
          },
        });

        await auditLog(tx, goal.id, 'GOAL', 'QUARTERLY_CHECK_IN_SUBMITTED', userId, {
          quarter: quarterlyPeriod,
          actualAchievement,
          currentStatus: update.currentStatus,
          achievementPercent,
        });

        return progressUpdate;
      });

      return await Promise.all(updatePromises);
    }, { timeout: 15000 });
  }

  static async logQuarterlyUpdate(
    userId: string,
    data: {
      goalId: string;
      quarter: Quarter;
      employeeStatus: CurrentStatus;
      achievementPercent: number;
      actualAchievement?: number;
      keyResultUpdates?: { id: string; currentValue: number }[];
    }
  ) {
    return await this.submitEmployeeCheckIns(userId, {
      quarter: data.quarter,
      updates: [
        {
          goalId: data.goalId,
          actualAchievement: data.actualAchievement ?? data.achievementPercent,
          currentStatus: data.employeeStatus,
          quarterlyPeriod: data.quarter,
          uomType: UomType.MIN,
        },
      ],
    });
  }

  static async getTeamCheckIns(managerId: string) {
    return await prisma.progressUpdate.findMany({
      where: {
        goal: {
          deletedAt: null,
          status: GoalStatus.ACTIVE,
          user: { managerId },
        },
      },
      include: {
        goal: {
          include: {
            keyResults: { orderBy: { createdAt: 'asc' } },
            user: { select: { id: true, fullName: true, email: true } },
          },
        },
      },
      orderBy: [{ isLocked: 'asc' }, { updatedAt: 'desc' }],
    });
  }

  static async reviewTeamCheckIn(
    managerId: string,
    data: { progressUpdateId: string; managerComment: string }
  ) {
    return await prisma.$transaction(async (tx) => {
      const update = await tx.progressUpdate.findUnique({
        where: { id: data.progressUpdateId },
        include: { goal: { include: { user: true } } },
      });

      if (!update) throw new Error('Progress update not found');
      if (update.goal.user.managerId !== managerId) {
        throw new Error('Only the reporting manager can review this check-in');
      }
      if (update.isLocked) throw new Error('This quarterly check-in is already locked');

      const reviewed = await tx.progressUpdate.update({
        where: { id: update.id },
        data: {
          managerComment: data.managerComment,
          isLocked: true,
          reviewedAt: new Date(),
        },
      });

      await auditLog(tx, update.goalId, 'GOAL', 'QUARTERLY_CHECK_IN_REVIEWED', managerId, {
        quarter: update.quarter,
        progressUpdateId: update.id,
      });

      return reviewed;
    });
  }
}
