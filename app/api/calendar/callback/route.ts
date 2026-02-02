import { NextRequest, NextResponse } from "next/server";
import { getOAuth2Client } from "@/lib/google-calendar";
import { connectDB } from "@/lib/db";
import { User } from "@/lib/models";
import mongoose from "mongoose";

export async function GET(req: NextRequest) {
  const state = req.cookies.get("calendar_connect_state")?.value;
  const userId = req.cookies.get("calendar_connect_user")?.value;
  const code = req.nextUrl.searchParams.get("code");
  const returnedState = req.nextUrl.searchParams.get("state");
  const baseUrl = process.env.NEXTAUTH_URL?.replace(/\/$/, "") || "http://localhost:3000";
  const rosterBase = `${baseUrl}/roster`;

  const clearCookies = (res: NextResponse) => {
    res.cookies.set("calendar_connect_state", "", { maxAge: 0, path: "/" });
    res.cookies.set("calendar_connect_user", "", { maxAge: 0, path: "/" });
    return res;
  };

  let redirectTo = rosterBase;

  if (!state || !returnedState || state !== returnedState || !userId || !code) {
    const missing = !state ? "state" : !returnedState ? "returned_state" : !userId ? "user" : "code";
    redirectTo = `${rosterBase}?calendar=error&message=missing_${missing}`;
    const res = NextResponse.redirect(redirectTo);
    return clearCookies(res);
  }

  try {
    await connectDB();
    const oauth2 = getOAuth2Client();
    const { tokens } = await oauth2.getToken(code);
    const refreshToken = tokens.refresh_token;
    if (!refreshToken) {
      redirectTo = `${rosterBase}?calendar=error&message=no_refresh_token`;
    } else {
      const updateResult = await User.updateOne(
        { _id: new mongoose.Types.ObjectId(userId) },
        {
          $set: {
            googleCalendarRefreshToken: refreshToken,
            googleCalendarConnectedAt: new Date(),
          },
        }
      );
      if (updateResult.modifiedCount === 1 || updateResult.matchedCount === 1) {
        redirectTo = `${rosterBase}?calendar=connected`;
      } else {
        redirectTo = `${rosterBase}?calendar=error&message=user_not_found`;
      }
    }
  } catch (err) {
    console.error("[calendar/callback]", err);
    const msg = err instanceof Error ? err.message : "token_exchange_failed";
    redirectTo = `${rosterBase}?calendar=error&message=${encodeURIComponent(msg)}`;
  }

  const res = NextResponse.redirect(redirectTo);
  return clearCookies(res);
}
