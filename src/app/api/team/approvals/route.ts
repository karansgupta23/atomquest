import { withAuth } from '@/server/middleware/auth';
import { prisma } from '@/lib/prisma';
import { GoalStatus, Role, User } from '@prisma/client';
import { successResponse, errorResponse } from '@/server/utils/apiResponse';

export const GET = withAuth(async (_req: Request, _context, user: User) => {
  try {
    const directReports = await prisma.user.findMany({
      where: {
        managerId: user.id,
        role: Role.EMPLOYEE,
        deletedAt: null,
      },
      select: { id: true },
    });
    const directReportIds = directReports.map((report) => report.id);

    if (directReportIds.length === 0) {
      return successResponse([], "Retrieved pending team approvals");
    }

    const goals = await prisma.goal.findMany({
      where: {
        status: GoalStatus.PENDING_APPROVAL,
        userId: { in: directReportIds },
        deletedAt: null
      },
      include: {
        user: { select: { id: true, fullName: true, email: true } },
        keyResults: true
      },
      orderBy: { updatedAt: 'desc' }
    });
    return successResponse(goals, "Retrieved pending team approvals");
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load approvals";
    return errorResponse(message, "SERVER_ERROR", 500);
  }
}, [Role.MANAGER]);
