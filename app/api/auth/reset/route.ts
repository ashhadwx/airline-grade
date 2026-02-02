import { NextRequest } from "next/server";
import bcrypt from "bcryptjs";
import { connectDB } from "@/lib/db";
import { User, PasswordResetToken } from "@/lib/models";
import { resetPasswordSchema } from "@/lib/validations/auth";
import { apiError, apiSuccess } from "@/lib/api";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = resetPasswordSchema.safeParse(body);
    if (!parsed.success) {
      return apiError("Invalid input", "VALIDATION_ERROR", parsed.error.flatten(), 400);
    }
    const { token, password } = parsed.data;
    await connectDB();
    const tokens = await PasswordResetToken.find({}).lean();
    let matched: { userId: string; orgId: string } | null = null;
    for (const t of tokens) {
      if (t.usedAt || new Date() > t.expiresAt) continue;
      const valid = await bcrypt.compare(token, t.tokenHash);
      if (valid) {
        matched = { userId: String(t.userId), orgId: String(t.orgId) };
        break;
      }
    }
    if (!matched) {
      return apiError("Invalid or expired token", "INVALID_TOKEN", undefined, 400);
    }
    const passwordHash = await bcrypt.hash(password, 10);
    await User.updateOne(
      { _id: matched.userId, orgId: matched.orgId },
      { $set: { passwordHash } }
    );
    await PasswordResetToken.updateMany(
      { userId: matched.userId },
      { $set: { usedAt: new Date() } }
    );
    return apiSuccess({ message: "Password reset successfully." });
  } catch (e) {
    console.error(e);
    return apiError("Something went wrong", "INTERNAL_ERROR", undefined, 500);
  }
}
