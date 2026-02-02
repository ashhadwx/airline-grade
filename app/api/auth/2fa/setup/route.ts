import { generateSecret, generateURI } from "otplib";
import QRCode from "qrcode";
import { connectDB } from "@/lib/db";
import { requireAuth, apiError, apiSuccess } from "@/lib/api";

const APP_NAME = "Air Hostess Schedule";

export async function POST() {
  const { session, error } = await requireAuth();
  if (error) return error;
  const userId = session!.user.id;
  if (!userId) return apiError("Unauthorized", "UNAUTHORIZED", undefined, 401);
  try {
    await connectDB();
    const { User } = await import("@/lib/models");
    const user = await User.findById(userId).select("email totpSecret totpEnabled").lean();
    if (!user) return apiError("Not found", "NOT_FOUND", undefined, 404);
    if ((user as { totpEnabled?: boolean }).totpEnabled) {
      return apiError("2FA is already enabled", "CONFLICT", undefined, 409);
    }
    const userEmail = (user as Record<string, unknown>).email as string;
    // Use otplib to avoid speakeasy bundling/Buffer issues in Next.js
    const base32 = generateSecret({ length: 20 });
    await User.updateOne(
      { _id: userId },
      { $set: { totpSecret: base32, totpEnabled: false } }
    );
    const otpauthUrl = generateURI({
      secret: base32,
      label: userEmail,
      issuer: APP_NAME,
    });
    const qrDataUrl = await QRCode.toDataURL(otpauthUrl, { width: 200, margin: 2 });
    return apiSuccess({ secret: base32, otpauthUrl, qrDataUrl });
  } catch (e) {
    console.error("[2fa/setup]", e);
    return apiError("Setup failed", "INTERNAL_ERROR", undefined, 500);
  }
}
