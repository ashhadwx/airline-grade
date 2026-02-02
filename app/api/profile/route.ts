import { NextRequest } from "next/server";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import { profileSchema, changePasswordSchema } from "@/lib/validations/auth";
import { requireAuth, apiError, apiSuccess } from "@/lib/api";
import bcrypt from "bcryptjs";

export async function GET() {
  try {
    const { session, error } = await requireAuth();
    if (error) return error;
    const id = session!.user.id;
    if (!id || !mongoose.Types.ObjectId.isValid(id)) {
      return apiError("Unauthorized", "UNAUTHORIZED", undefined, 401);
    }
    await connectDB();
    const { User } = await import("@/lib/models");
    const filter: { _id: mongoose.Types.ObjectId; orgId?: string } = { _id: new mongoose.Types.ObjectId(id) };
    if (session!.user.orgId) filter.orgId = session!.user.orgId as string;
    const user = await User.findOne(filter)
      .select("-passwordHash -totpSecret")
      .lean();
    if (!user) return apiError("Not found", "NOT_FOUND", undefined, 404);
    return apiSuccess(user);
  } catch (e) {
    console.error("[GET /api/profile]", e);
    return apiError("Failed to load profile", "INTERNAL_ERROR", undefined, 500);
  }
}

export async function PUT(req: NextRequest) {
  const { session, error } = await requireAuth();
  if (error) return error;
  const id = session!.user.id;
  if (!id || !mongoose.Types.ObjectId.isValid(id)) {
    return apiError("Unauthorized", "UNAUTHORIZED", undefined, 401);
  }
  try {
    const body = await req.json();
    const { User } = await import("@/lib/models");
    if (body.currentPassword !== undefined) {
      const parsed = changePasswordSchema.safeParse(body);
      if (!parsed.success) {
        return apiError("Invalid input", "VALIDATION_ERROR", parsed.error.flatten(), 400);
      }
      await connectDB();
      const user = await User.findById(id);
      if (!user) return apiError("Not found", "NOT_FOUND", undefined, 404);
      const valid = await bcrypt.compare(parsed.data.currentPassword, user.passwordHash);
      if (!valid) return apiError("Current password is wrong", "UNAUTHORIZED", undefined, 401);
      user.passwordHash = await bcrypt.hash(parsed.data.newPassword, 10);
      await user.save();
      return apiSuccess({ message: "Password updated" });
    }
    const parsed = profileSchema.safeParse(body);
    if (!parsed.success) {
      return apiError("Invalid input", "VALIDATION_ERROR", parsed.error.flatten(), 400);
    }
    await connectDB();
    await User.updateOne(
      { _id: id, orgId: session!.user.orgId },
      { $set: parsed.data }
    );
    const user = await User.findById(id).select("-passwordHash -totpSecret").lean();
    return apiSuccess(user);
  } catch (e) {
    console.error("[PUT /api/profile]", e);
    return apiError("Failed to update profile", "INTERNAL_ERROR", undefined, 500);
  }
}
