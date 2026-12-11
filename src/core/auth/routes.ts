import type { UserRole } from "@/core/auth/rbac";

export const ROLE_HOME_PATHS: Record<UserRole, string> = {
  CITIZEN: "/citizen",
  BHW: "/bhw",
  PROFESSIONAL: "/professional",
  ADMIN: "/admin",
};

export function getRoleHomePath(role: UserRole): string {
  return ROLE_HOME_PATHS[role];
}
