import { createClient } from '@/lib/supabase/server';
import { prisma } from '@/lib/prisma';
import { successResponse, errorResponse } from '@/server/utils/apiResponse';

export const POST = async (req: Request) => {
  try {
    const { email, password } = await req.json();
    const supabase = await createClient();
    
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) return errorResponse(error.message, "AUTH_ERROR", 401);

    const user = await prisma.user.findFirst({
      where: {
        deletedAt: null,
        OR: [
          { id: data.user.id },
          { email: data.user.email ?? email },
        ],
      },
      select: {
        id: true,
        email: true,
        fullName: true,
        role: true,
        teamId: true,
        managerId: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    if (!user) {
      await supabase.auth.signOut();
      return errorResponse("No application profile found for this account.", "PROFILE_NOT_FOUND", 403);
    }
    
    return successResponse(user, "Login successful");
  } catch (error) {
    const message = error instanceof Error ? error.message : "Login failed";
    return errorResponse(message, "SERVER_ERROR", 500);
  }
};
