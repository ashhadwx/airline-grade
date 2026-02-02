import { NextResponse } from "next/server";

/**
 * Chrome DevTools requests this URL automatically.
 * Returning a minimal JSON avoids 404s in the console/logs.
 */
export async function GET() {
  return NextResponse.json({});
}
