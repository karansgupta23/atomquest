import { withAuth } from '@/server/middleware/auth';
import { prisma } from '@/lib/prisma';
import { successResponse, errorResponse } from '@/server/utils/apiResponse';
import { GoalStatus, Quarter, Role } from '@prisma/client';
import { computeProgressScore } from '@/lib/progress-scoring';

function getCurrentQuarter(): Quarter {
  const month = new Date().getMonth();
  if (month < 3) return Quarter.Q1;
  if (month < 6) return Quarter.Q2;
  if (month < 9) return Quarter.Q3;
  return Quarter.Q4;
}

export const GET = withAuth(async () => {
  try {
    const currentQuarter = getCurrentQuarter();
    const [usersCount, goalsCount, pendingGoalsCount, latestAudits, usersWithGoals] = await Promise.all([
      prisma.user.count({ where: { deletedAt: null } }),
      prisma.goal.count({ where: { deletedAt: null } }),
      prisma.goal.count({ where: { status: 'PENDING_APPROVAL', deletedAt: null } }),
      prisma.auditLog.findMany({
        take: 10,
        orderBy: { timestamp: 'desc' },
        include: { actor: { select: { fullName: true, email: true } } }
      }),
      prisma.user.findMany({
        where: { deletedAt: null },
        orderBy: [{ role: 'asc' }, { fullName: 'asc' }],
        include: {
          manager: { select: { id: true, fullName: true, email: true } },
          goals: {
            where: { deletedAt: null, status: GoalStatus.ACTIVE },
            orderBy: { title: 'asc' },
            include: {
              progressUpdates: {
                where: { quarter: currentQuarter },
                orderBy: { updatedAt: 'desc' },
              },
              keyResults: { orderBy: { createdAt: 'asc' } },
            },
          },
        },
      })
    ]);

    const allUsers = usersWithGoals.map(({ goals: _goals, ...user }) => user);
    const activeGoals = usersWithGoals
      .flatMap((user) =>
        user.goals.map((goal) => ({
          ...goal,
          user: { id: user.id, fullName: user.fullName, email: user.email },
        }))
      )
      .sort((a, b) => {
        const employeeCompare = a.user.fullName.localeCompare(b.user.fullName);
        return employeeCompare || a.title.localeCompare(b.title);
      });

    const completionDashboard = activeGoals.map((goal) => {
      const progressUpdates = Array.isArray(goal.progressUpdates) ? goal.progressUpdates : [];
      const latestCheckIn = progressUpdates.reduce<(typeof progressUpdates)[number] | null>(
        (latest, update) => {
          if (!latest) return update;
          return new Date(update.updatedAt).getTime() > new Date(latest.updatedAt).getTime()
            ? update
            : latest;
        },
        null
      );
      const metric = goal.keyResults[0];
      const target = metric ? `${metric.targetValue} ${metric.unit}` : '100 %';
      const targetValue = metric?.targetValue ?? 100;
      const currentAchievement = latestCheckIn?.actualAchievement ?? goal.actualAchievement ?? 0;
      const actualAchievement = Number.parseFloat(String(currentAchievement)) || 0;
      const uomType = metric?.uomType ?? 'MIN';
      const calculatedScore = computeProgressScore(uomType || 'MIN', targetValue || 100, currentAchievement);
      const completionStatus = latestCheckIn
        ? latestCheckIn.isLocked
          ? 'REVIEWED'
          : 'SUBMITTED'
        : 'NOT_STARTED';

      return {
        goalId: goal.id,
        employeeName: goal.user.fullName,
        employeeEmail: goal.user.email,
        goalTitle: goal.title,
        target,
        currentQuarter,
        completionStatus,
        checkInStatus: latestCheckIn?.currentStatus ?? 'No Check-in Logged',
        actualAchievement,
        achievementPercent: calculatedScore,
        score: `${calculatedScore}%`,
        isLocked: latestCheckIn?.isLocked ?? false,
        submittedAt: latestCheckIn?.updatedAt ?? null,
      };
    });

    const completionSummary = {
      activeGoals: activeGoals.length,
      pending: completionDashboard.filter((item) => item.completionStatus === 'NOT_STARTED').length,
      submitted: completionDashboard.filter((item) => item.completionStatus === 'SUBMITTED').length,
      reviewed: completionDashboard.filter((item) => item.completionStatus === 'REVIEWED').length,
    };

    const reportRows = activeGoals.map((goal) => {
      const metric = goal.keyResults[0];
      const latestCheckIn = goal.progressUpdates[0];

      return {
        employeeName: goal.user.fullName,
        goalTitle: goal.title,
        target: metric ? `${metric.targetValue} ${metric.unit}` : '100 %',
        actualAchievement: Number(latestCheckIn?.actualAchievement ?? goal.actualAchievement ?? 0),
      };
    });

    return successResponse({
      stats: { usersCount, goalsCount, pendingGoalsCount, completionSummary },
      latestAudits,
      users: allUsers,
      recentUsers: allUsers.slice(0, 20),
      completionDashboard,
      reportRows,
    }, "Retrieved admin dashboard data");
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load admin dashboard";
    return errorResponse(message, "SERVER_ERROR", 500);
  }
}, [Role.ADMIN]);
