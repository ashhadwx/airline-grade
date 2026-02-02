import { withAuth } from "next-auth/middleware";
import { NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";

const publicPaths = ["/", "/auth/login", "/auth/forgot", "/auth/register", "/auth/reset"];
const authPathPrefix = "/auth";

/** Path prefix -> roles allowed to access (empty = all authenticated). Check order: more specific first. */
const roleRoutes: { prefix: string; roles: string[] }[] = [
  { prefix: "/organizations", roles: ["super_admin"] },
  { prefix: "/settings", roles: ["super_admin", "org_admin"] },
  { prefix: "/subscriptions", roles: ["super_admin", "org_admin"] },
  { prefix: "/users", roles: ["super_admin", "org_admin", "manager"] },
  { prefix: "/crew", roles: ["super_admin", "org_admin", "scheduler", "manager"] },
  { prefix: "/duties", roles: ["super_admin", "org_admin", "scheduler", "manager"] },
];

function isDashboardPath(path: string): boolean {
  return (
    path === "/dashboard" ||
    path.startsWith("/dashboard/") ||
    path === "/roster" ||
    path.startsWith("/roster/") ||
    path === "/profile" ||
    path.startsWith("/profile/") ||
    path === "/leaves" ||
    path.startsWith("/leaves/") ||
    path === "/swaps" ||
    path.startsWith("/swaps/") ||
    path === "/reports" ||
    path.startsWith("/reports/") ||
    path === "/users" ||
    path.startsWith("/users/") ||
    path === "/crew" ||
    path.startsWith("/crew/") ||
    path === "/duties" ||
    path.startsWith("/duties/") ||
    path === "/settings" ||
    path.startsWith("/settings/") ||
    path === "/organizations" ||
    path.startsWith("/organizations/") ||
    path === "/subscriptions" ||
    path.startsWith("/subscriptions/")
  );
}

export default withAuth(async function middleware(req) {
  const path = req.nextUrl.pathname;
  if (!isDashboardPath(path)) return NextResponse.next();

  const token = await getToken({ req });
  const role = (token?.role as string) ?? "";

  for (const { prefix, roles } of roleRoutes) {
    if (path === prefix || path.startsWith(prefix + "/")) {
      if (roles.length && !roles.includes(role)) {
        return NextResponse.redirect(new URL("/dashboard", req.url));
      }
      break;
    }
  }

  return NextResponse.next();
}, {
  callbacks: {
    authorized: ({ req, token }) => {
      const path = req.nextUrl.pathname;
      if (publicPaths.some((p) => path === p || path.startsWith("/auth/reset"))) return true;
      if (path.startsWith(authPathPrefix) && path !== "/auth/reset") {
        return !token;
      }
      return !!token;
    },
  },
  pages: { signIn: "/auth/login" },
});

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
