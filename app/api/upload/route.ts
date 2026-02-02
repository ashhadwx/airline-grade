import { NextRequest } from "next/server";
import { writeFile, mkdir } from "fs/promises";
import path from "path";
import { requireAuth, apiError, apiSuccess } from "@/lib/api";

const MAX_SIZE = 1024 * 1024 * 1024; // 1GB
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];

/** Upload root: UPLOAD_DIR env or project root "uploads". All files served at /api/serve-upload/profile/ */
const UPLOAD_ROOT =
  process.env.UPLOAD_DIR ?? path.join(process.cwd(), "uploads");

function getExt(mime: string): string {
  const map: Record<string, string> = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "image/gif": "gif",
  };
  return map[mime] ?? "jpg";
}

export async function POST(req: NextRequest) {
  const { session, error } = await requireAuth();
  if (error) return error;
  const userId = session!.user.id;
  if (!userId) return apiError("Unauthorized", "UNAUTHORIZED", undefined, 401);

  try {
    const formData = await req.formData();
    const file = formData.get("image") as File | null;
    if (!file || !(file instanceof File)) {
      return apiError("No image file", "BAD_REQUEST", undefined, 400);
    }
    if (!ALLOWED_TYPES.includes(file.type)) {
      return apiError(
        "Invalid type. Use JPEG, PNG, WebP or GIF.",
        "BAD_REQUEST",
        undefined,
        400
      );
    }
    if (file.size > MAX_SIZE) {
      return apiError("Image must be under 1GB", "BAD_REQUEST", undefined, 400);
    }

    const ext = getExt(file.type);
    const filename = `${userId}-${Date.now()}.${ext}`;
    const dir = path.join(UPLOAD_ROOT, "profile");
    await mkdir(dir, { recursive: true });
    const filepath = path.join(dir, filename);
    const buffer = Buffer.from(await file.arrayBuffer());
    await writeFile(filepath, buffer);
    const url = `/api/serve-upload/profile/${filename}`;
    return apiSuccess({ url });
  } catch (e) {
    console.error("[POST /api/upload]", e);
    return apiError("Upload failed", "INTERNAL_ERROR", undefined, 500);
  }
}
