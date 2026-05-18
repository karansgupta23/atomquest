import { createClient } from '@/lib/supabase/server';
import { Role, User } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { errorResponse } from '../utils/apiResponse';

export type AuthenticatedRequest = Request & { user?: User };

export function withAuth<Context = unknown>(
  handler: (req: Request, context: Context, user: User) => Promise<Response>,
  allowedRoles?: Role[]
) {
  return async (req: Request, context: Context) => {
    try {
      const supabase = await createClient();
      const { data: { user: authUser }, error } = await supabase.auth.getUser();

      if (error || !authUser) {
        return errorResponse("Unauthorized", "UNAUTHORIZED", 401);
      }

      const dbUser = await prisma.user.findFirst({
        where: {
          deletedAt: null,
          OR: [
            { id: authUser.id },
            { email: authUser.email ?? '' },
          ],
        },
      });

      if (!dbUser) {
        return errorResponse("Application profile not found", "PROFILE_NOT_FOUND", 403);
      }

      if (allowedRoles && !allowedRoles.includes(dbUser.role)) {
        return errorResponse("Forbidden: Insufficient role", "FORBIDDEN", 403);
      }

      return await handler(req, context, dbUser);
    } catch (err) {
      console.error("[AUTH_MIDDLEWARE_ERROR]", err);
      return errorResponse("Internal server error", "INTERNAL_SERVER_ERROR", 500);
    }
  };
}
