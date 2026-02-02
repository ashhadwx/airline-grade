import type { Role } from "@/lib/constants";

/**
 * Client-safe role helpers. Do not import auth or db here so this file
 * can be used in "use client" components without pulling server-only code.
 */

/** Roles the current user can create or assign. Super Admin: org_admin, scheduler, manager, crew; Org Admin / Manager: manager, crew. */
export function getAllowedRolesForCreation(role: Role): Role[] {
  switch (role) {
    case "super_admin":
      return ["org_admin", "scheduler", "manager", "crew"];
    case "org_admin":
    case "manager":
      return ["manager", "crew"];
    default:
      return [];
  }
}
