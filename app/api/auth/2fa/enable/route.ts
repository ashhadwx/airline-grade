import { NextRequest } from "next/server";
import { generate } from "otplib";
import { connectDB } from "@/lib/db";
import { requireAuth, apiError, apiSuccess } from "@/lib/api";

const STEP_SEC = 30;
const WINDOW_STEPS = 5; // ±150s

export async function POST(req: NextRequest) {
  const { session, error } = await requireAuth();
  if (error) return error;
  const userId = session!.user.id;
  if (!userId) return apiError("Unauthorized", "UNAUTHORIZED", undefined, 401);
  try {
    const body = await req.json();
    const raw = body?.code != null ? String(body.code).replace(/\s/g, "").replace(/\D/g, "") : "";
    const code = raw.length <= 6 ? raw.padStart(6, "0") : raw.slice(0, 6);
    if (!/^\d{6}$/.test(code)) {
      return apiError("Enter the 6-digit code from your authenticator app", "VALIDATION_ERROR", undefined, 400);
    }
    await connectDB();
    const { User } = await import("@/lib/models");
    const user = await User.findById(userId).select("totpSecret totpEnabled").lean();
    if (!user) return apiError("Not found", "NOT_FOUND", undefined, 404);
    const secret = (user as { totpSecret?: string }).totpSecret?.trim();
    if (!secret) return apiError("Run 2FA setup first", "BAD_REQUEST", undefined, 400);
    if ((user as { totpEnabled?: boolean }).totpEnabled) {
      return apiSuccess({ message: "2FA is already enabled" });
    }
    // Verify using same otplib as setup: generate expected token for each time step in window
    const nowSec = Math.floor(Date.now() / 1000);
    let verified = false;
    for (let d = -WINDOW_STEPS * STEP_SEC; d <= WINDOW_STEPS * STEP_SEC && !verified; d += STEP_SEC) {
      const epoch = nowSec + d;
      const expected = await generate({ secret, epoch });
      if (expected === code) verified = true;
    }
    if (!verified) {
      return apiError("Invalid code. Try again. Check that your device time is correct.", "INVALID_CODE", undefined, 400);
    }
    await User.updateOne({ _id: userId }, { $set: { totpEnabled: true } });
    return apiSuccess({ message: "Two-factor authentication enabled" });
  } catch (e) {
    console.error("[2fa/enable]", e);
    return apiError("Enable failed", "INTERNAL_ERROR", undefined, 500);
  }
}
