import { createClient } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";
import { successResponse, errorResponse } from "@/server/utils/apiResponse";

export const POST = async (req: Request) => {
  try {
    // ✅ Read body once (important)
    const body = await req.json();
    console.log("REGISTER BODY:", body);

    const { email, password, fullName } = body;

    // ✅ Basic validation (prevents Supabase weird errors)
    if (!email || !password) {
      return errorResponse("Email and password are required", "VALIDATION_ERROR", 400);
    }

    const supabase = await createClient();

    // 🔐 Supabase signup
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          full_name: fullName || "",
        },
      },
    });

    if (error) {
      console.log("SUPABASE ERROR:", error);
      return errorResponse(error.message, "AUTH_ERROR", 400);
    }

    // 🧠 Store in DB (Prisma)
    if (data?.user) {
      try {
        await prisma.user.create({
          data: {
            id: data.user.id,
            email: data.user.email ?? email,
            fullName: fullName || "",
            role: "EMPLOYEE",
          },
        });
      } catch (dbErr) {
        console.log("PRISMA INSERT ERROR:", dbErr);
      }
    }

    return successResponse(data.user, "Registration successful");
  } catch (error: any) {
    console.log("REGISTER ROUTE ERROR:", error);
    return errorResponse(error.message, "SERVER_ERROR", 500);
  }
};