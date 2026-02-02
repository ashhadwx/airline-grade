import { NextRequest } from "next/server";
import crypto from "crypto";
import bcrypt from "bcryptjs";
import { connectDB } from "@/lib/db";
import { User, PasswordResetToken } from "@/lib/models";
import type { IUser } from "@/lib/models/User";
import { forgotPasswordSchema } from "@/lib/validations/auth";
import { apiError, apiSuccess } from "@/lib/api";
import { sendPasswordResetEmail } from "@/lib/email";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = forgotPasswordSchema.safeParse(body);
    if (!parsed.success) {
      return apiError("Invalid input", "VALIDATION_ERROR", parsed.error.flatten(), 400);
    }
    const { email } = parsed.data;
    await connectDB();
    const user = (await User.findOne({ email }).select("orgId _id email").lean()) as Pick<IUser, "orgId" | "_id" | "email"> | null;
    if (!user) {
      return apiSuccess({ message: "If an account exists, you will receive an email." });
    }
    const token = crypto.randomBytes(32).toString("hex");
    const tokenHash = await bcrypt.hash(token, 10);
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000);
    await PasswordResetToken.create({
      orgId: user.orgId,
      userId: user._id,
      tokenHash,
      expiresAt,
    });
    const baseUrl = process.env.NEXTAUTH_URL || "http://localhost:3000";
    const resetLink = `${baseUrl}/auth/reset?token=${token}`;
    await sendPasswordResetEmail(user.email, resetLink);
    return apiSuccess({ message: "If an account exists, you will receive an email." });
  } catch (e) {
    console.error(e);
    return apiError("Something went wrong", "INTERNAL_ERROR", undefined, 500);
  }
}
