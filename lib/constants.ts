export const ROLES = {
  SUPER_ADMIN: "super_admin",
  ORG_ADMIN: "org_admin",
  SCHEDULER: "scheduler",
  MANAGER: "manager",
  CREW: "crew",
} as const;

export type Role = (typeof ROLES)[keyof typeof ROLES];

export const ROLE_LABELS: Record<Role, string> = {
  [ROLES.SUPER_ADMIN]: "Super Admin",
  [ROLES.ORG_ADMIN]: "Org Admin",
  [ROLES.SCHEDULER]: "Scheduler",
  [ROLES.MANAGER]: "Manager",
  [ROLES.CREW]: "Crew",
};

export const DUTY_TYPES = {
  FLIGHT: "flight",
  STANDBY: "standby",
  OFF: "off",
  REST: "rest",
  TRAINING: "training",
} as const;

export type DutyType = (typeof DUTY_TYPES)[keyof typeof DUTY_TYPES];

export const LEAVE_TYPES = ["sick", "casual", "vacation", "emergency"] as const;
export type LeaveType = (typeof LEAVE_TYPES)[number];

export const LEAVE_STATUSES = ["pending", "approved", "rejected"] as const;
export type LeaveStatus = (typeof LEAVE_STATUSES)[number];

export const SWAP_STATUSES = ["pending", "approved", "rejected"] as const;
export type SwapStatus = (typeof SWAP_STATUSES)[number];

export const DEFAULT_MIN_REST_HOURS = 12;
export const DEFAULT_MAX_DUTY_HOURS_DAY = 14;
export const DEFAULT_MAX_DUTY_HOURS_WEEK = 60;
