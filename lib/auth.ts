import type { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import GoogleProvider from "next-auth/providers/google";
import crypto from "crypto";
import { connectDB } from "@/lib/db";
import type { IUser } from "@/lib/models/User";
import type { IOrganization } from "@/lib/models/Organization";
import bcrypt from "bcryptjs";

const defaultOrgCode = process.env.DEFAULT_ORG_CODE || "DEMO";

export const authOptions: NextAuthOptions = {
  session: { strategy: "jwt", maxAge: 30 * 24 * 60 * 60 },
  pages: { signIn: "/auth/login" },
  providers: [
    ...(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
      ? [
          GoogleProvider({
            clientId: process.env.GOOGLE_CLIENT_ID,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET,
          }),
        ]
      : []),
    CredentialsProvider({
      name: "credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
        totpCode: { label: "Authentication code", type: "text" },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) return null;
        await connectDB();
        const { User } = await import("@/lib/models");
        const user = (await User.findOne({ email: credentials.email }).lean()) as (IUser & { totpSecret?: string; totpEnabled?: boolean }) | null;
        if (!user || !user.passwordHash) return null;
        const valid = await bcrypt.compare(credentials.password, user.passwordHash);
        if (!valid) return null;
        if (user.totpEnabled && user.totpSecret) {
          const code = (credentials.totpCode ?? "").replace(/\s/g, "").replace(/\D/g, "").padStart(6, "0").slice(0, 6);
          if (code.length !== 6) return null;
          const { generate } = await import("otplib");
          const secret = user.totpSecret.trim();
          const nowSec = Math.floor(Date.now() / 1000);
          const STEP = 30;
          const WINDOW = 5;
          let ok = false;
          for (let d = -WINDOW * STEP; d <= WINDOW * STEP && !ok; d += STEP) {
            const expected = await generate({ secret, epoch: nowSec + d });
            if (expected === code) ok = true;
          }
          if (!ok) return null;
        }
        await User.updateOne(
          { _id: user._id },
          { $set: { lastLoginAt: new Date() } }
        );
        return {
          id: String(user._id),
          email: user.email,
          name: user.name,
          image: (user as IUser & { image?: string }).image ?? null,
          role: user.role,
          orgId: String(user.orgId),
        };
      },
    }),
  ],
  callbacks: {
    async signIn({ user: oauthUser, account }) {
      if (account?.provider !== "google" || !oauthUser?.email) return true;
      await connectDB();
      const { User, Organization } = await import("@/lib/models");
      let user = (await User.findOne({ email: oauthUser.email }).lean()) as IUser | null;
      if (!user) {
        const org = (await Organization.findOne({ code: defaultOrgCode }).select("_id").lean()) as Pick<IOrganization, "_id"> | null;
        if (!org) return false;
        const newUser = await User.create({
          orgId: org._id,
          name: oauthUser.name || oauthUser.email.split("@")[0],
          email: oauthUser.email,
          passwordHash: await bcrypt.hash(crypto.randomBytes(32).toString("hex"), 10),
          role: "crew",
          status: "active",
          image: (oauthUser as { image?: string }).image ?? undefined,
        });
        user = newUser.toObject();
      }
      return true;
    },
    async jwt({ token, user, account, profile }) {
      try {
        if (user) {
          const u = user as { id?: string; role?: string; orgId?: string; image?: string | null };
          if (account?.provider === "credentials" && u.id) {
            token.id = u.id;
            token.role = u.role ?? "";
            token.orgId = u.orgId ?? "";
            token.image = u.image ?? null;
          } else if (account?.provider === "google" && profile?.email) {
            token.email = (profile as { email?: string }).email;
          }
        }
        const email = (token.email as string) || (profile as { email?: string })?.email;
        const needsDbId = !token.id || String(token.id).length !== 24;
        if (email && needsDbId) {
          await connectDB();
          const { User } = await import("@/lib/models");
          const dbUser = (await User.findOne({ email }).select("_id role orgId image").lean()) as Pick<IUser, "_id" | "role" | "orgId" | "image"> | null;
          if (dbUser) {
            token.id = String(dbUser._id);
            token.role = dbUser.role;
            token.orgId = String(dbUser.orgId);
            token.image = dbUser.image ?? null;
          }
        }
      } catch (err) {
        console.error("[NextAuth] jwt callback error:", err);
      }
      return token;
    },
    async session({ session, token }) {
      try {
        if (session?.user && token) {
          (session.user as { id: string }).id = (token?.id as string) ?? "";
          (session.user as { role: string }).role = (token?.role as string) ?? "";
          (session.user as { orgId: string }).orgId = (token?.orgId as string) ?? "";
          (session.user as { image?: string | null }).image = (token?.image as string | null) ?? null;
        }
      } catch (err) {
        console.error("[NextAuth] session callback error:", err);
      }
      return session ?? { user: {}, expires: "" };
    },
  },
};
