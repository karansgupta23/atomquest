import { Role } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { withAuth } from '@/server/middleware/auth';
import { successResponse, errorResponse } from '@/server/utils/apiResponse';

type AssignManagerBody = {
  employeeId?: unknown;
  managerId?: unknown;
};

export const POST = withAuth(async (req: Request) => {
  try {
    const body = (await req.json().catch(() => ({}))) as AssignManagerBody;
    const employeeId = typeof body.employeeId === 'string' ? body.employeeId : null;
    const managerId = typeof body.managerId === 'string' ? body.managerId : null;

    if (!employeeId || !managerId) {
      return errorResponse('Employee and manager are required.', 'VALIDATION_ERROR', 400);
    }

    const [employee, manager] = await Promise.all([
      prisma.user.findFirst({
        where: { id: employeeId, role: Role.EMPLOYEE, deletedAt: null },
        select: { id: true },
      }),
      prisma.user.findFirst({
        where: { id: managerId, role: Role.MANAGER, deletedAt: null },
        select: { id: true },
      }),
    ]);

    if (!employee) {
      return errorResponse('Employee not found.', 'NOT_FOUND', 404);
    }

    if (!manager) {
      return errorResponse('Manager not found.', 'NOT_FOUND', 404);
    }

    const updatedEmployee = await prisma.user.update({
      where: { id: employee.id },
      data: { managerId: manager.id },
      select: {
        id: true,
        fullName: true,
        email: true,
        role: true,
        managerId: true,
        manager: { select: { id: true, fullName: true, email: true } },
      },
    });

    return successResponse(updatedEmployee, 'Manager assigned successfully');
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to assign manager';
    return errorResponse(message, 'SERVER_ERROR', 500);
  }
}, [Role.ADMIN]);
