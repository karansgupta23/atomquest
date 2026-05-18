import { withAuth } from '@/server/middleware/auth';
import { successResponse } from '@/server/utils/apiResponse';
import { User } from '@prisma/client';

export const GET = withAuth(async (_req: Request, _context: unknown, user: User) => {
  return successResponse(user, "Authenticated user data");
});
