import { NextRequest } from "next/server";
import { readFile } from "fs/promises";
import path from "path";

/** Same root as upload route: UPLOAD_DIR env or project root "uploads" */
const UPLOAD_ROOT =
  process.env.UPLOAD_DIR ?? path.join(process.cwd(), "uploads");
const MIME: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".gif": "image/gif",
};

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  const pathSegments = await params;
  const safePath = Array.isArray(pathSegments.path) ? pathSegments.path : [pathSegments.path];
  if (safePath.some((p) => p === ".." || p === "")) {
    return new Response("Forbidden", { status: 403 });
  }
  const relativePath = path.join(...safePath);
  const resolved = path.resolve(UPLOAD_ROOT, relativePath);
  const uploadDirResolved = path.resolve(UPLOAD_ROOT);
  if (!resolved.startsWith(uploadDirResolved + path.sep) && resolved !== uploadDirResolved) {
    return new Response("Forbidden", { status: 403 });
  }
  try {
    const buffer = await readFile(resolved);
    const ext = path.extname(resolved).toLowerCase();
    const contentType = MIME[ext] ?? "application/octet-stream";
    return new Response(buffer, {
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
