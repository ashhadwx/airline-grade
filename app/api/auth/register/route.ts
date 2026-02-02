import { NextRequest } from "next/server";
import bcrypt from "bcryptjs";
import { connectDB } from "@/lib/db";
import { Organization, User } from "@/lib/models";
import type { IOrganization } from "@/lib/models/Organization";
import { registerSchema } from "@/lib/validations/auth";
import { apiError, apiSuccess } from "@/lib/api";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return apiError("Invalid input", "VALIDATION_ERROR", parsed.error.flatten(), 400);
    }
    const { name, email, password, orgCode } = parsed.data;
    await connectDB();
    const org = (await Organization.findOne({ code: orgCode.toUpperCase().trim() }).select("_id").lean()) as Pick<IOrganization, "_id"> | null;
    if (!org) {
      return apiError("Invalid organization code", "INVALID_ORG_CODE", undefined, 400);
    }
    const existing = await User.findOne({
      orgId: org._id,
      email,
    });
    if (existing) {
      return apiError("An account with this email already exists in this organization", "EMAIL_EXISTS", undefined, 409);
    }
    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({
      orgId: org._id,
      name,
      email,
      passwordHash,
      role: "crew",
      status: "active",
    });
    const out = user.toObject();
    delete (out as Record<string, unknown>).passwordHash;
    return apiSuccess(
      { message: "Registration successful. You can now sign in.", user: out },
      201
    );
  } catch (e) {
    console.error(e);
    return apiError("Registration failed", "INTERNAL_ERROR", undefined, 500);
  }
}
