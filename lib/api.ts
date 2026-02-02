import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import type { Role } from "@/lib/constants";
import { NextResponse } from "next/server";

export { getAllowedRolesForCreation } from "@/lib/rbac";

export interface ApiError {
  message: string;
  code?: string;
  details?: unknown;
}

export function apiError(message: string, code?: string, details?: unknown, status = 400) {
  return NextResponse.json(
    { error: { message, code, details } as ApiError },
    { status }
  );
}

export function apiSuccess<T>(data: T, status = 200) {
  return NextResponse.json(data, { status });
}

export async function getSession() {
  return getServerSession(authOptions);
}

export async function requireAuth() {
  const session = await getSession();
  if (!session?.user?.id) {
    return { session: null, error: apiError("Unauthorized", "UNAUTHORIZED", undefined, 401) };
  }
  return { session, error: null };
}

const ROLE_HIERARCHY: Record<Role, number> = {
  super_admin: 5,
  org_admin: 4,
  scheduler: 3,
  manager: 2,
  crew: 1,
};

export async function requireRole(allowedRoles: Role[]) {
  const { session, error } = await requireAuth();
  if (error) return { session: null, orgId: null, error };

  const userRole = session!.user.role as Role;
  const allowed = allowedRoles.includes(userRole) || userRole === "super_admin";
  if (!allowed) {
    return {
      session: null,
      orgId: null,
      error: apiError("Forbidden", "FORBIDDEN", undefined, 403),
    };
  }

  const orgId = session!.user.orgId as string | undefined;
  return { session: session!, orgId, error: null };
}

export function canManageOrg(role: Role): boolean {
  return ROLE_HIERARCHY[role] >= ROLE_HIERARCHY.org_admin;
}

export function canManageCrew(role: Role): boolean {
  return ROLE_HIERARCHY[role] >= ROLE_HIERARCHY.manager;
}

export function canManageDuties(role: Role): boolean {
  return ROLE_HIERARCHY[role] >= ROLE_HIERARCHY.manager;
}

/**
 * Check if organization has active subscription (for subscription-based restrictions)
 * Super admins bypass subscription checks
 */
export async function requireSubscription(orgId: string | undefined, role: Role) {
  if (role === "super_admin") {
    return { allowed: true, error: null };
  }
  
  if (!orgId) {
    return {
      allowed: false,
      error: apiError("Organization ID required", "BAD_REQUEST", undefined, 400),
    };
  }
  
  const { hasActiveSubscription } = await import("@/lib/subscriptions/check");
  const hasSubscription = await hasActiveSubscription(orgId);
  
  if (!hasSubscription) {
    return {
      allowed: false,
      error: apiError(
        "Active subscription required. Please subscribe to continue using this feature.",
        "SUBSCRIPTION_REQUIRED",
        undefined,
        402
      ),
    };
  }
  
  return { allowed: true, error: null };
}

