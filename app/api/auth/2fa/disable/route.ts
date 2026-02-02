import { NextRequest } from "next/server";
import { connectDB } from "@/lib/db";
import { requireAuth, apiError, apiSuccess } from "@/lib/api";
import bcrypt from "bcryptjs";

export async function POST(req: NextRequest) {
  const { session, error } = await requireAuth();
  if (error) return error;
  const userId = session!.user.id;
  if (!userId) return apiError("Unauthorized", "UNAUTHORIZED", undefined, 401);
  try {
    const body = await req.json();
    const password = body?.password;
    if (!password) {
      return apiError("Password required to disable 2FA", "VALIDATION_ERROR", undefined, 400);
    }
    await connectDB();
    const { User } = await import("@/lib/models");
    const user = await User.findById(userId);
    if (!user) return apiError("Not found", "NOT_FOUND", undefined, 404);
    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) return apiError("Wrong password", "UNAUTHORIZED", undefined, 401);
    await User.updateOne(
      { _id: userId },
      { $unset: { totpSecret: "" }, $set: { totpEnabled: false } }
    );
    return apiSuccess({ message: "Two-factor authentication disabled" });
  } catch (e) {
    console.error("[2fa/disable]", e);
    return apiError("Disable failed", "INTERNAL_ERROR", undefined, 500);
  }
}
