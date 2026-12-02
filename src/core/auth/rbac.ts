import { ForbiddenError } from "@/core/errors";

export type UserRole = "CITIZEN" | "BHW" | "PROFESSIONAL" | "ADMIN";
export type UserStatus = "ACTIVE" | "DEACTIVATED";

export type PermissionAction =
  | "patient:search"
  | "patient:create_walkin"
  | "patient:read"
  | "patient:update_clinical"
  | "patient:update_contact"
  | "patient:issue_claim_code"
  | "patient:claim"
  | "referral:create"
  | "slot:manage_own"
  | "appointment:request"
  | "appointment:manage"
  | "consultation:create"
  | "prescription:issue"
  | "prescription:read"
  | "prescription:pdf"
  | "dose:log_own"
  | "resource:read_published"
  | "resource:write"
  | "admin:manage_users"
  | "admin:read_audit_logs"
  | "admin:read_health";

export interface ActorContext {
  userId: string;
  role: UserRole;
  status: UserStatus;
}

const ROLE_ACTIONS: Record<UserRole, ReadonlySet<PermissionAction>> = {
  CITIZEN: new Set([
    "patient:read",
    "patient:update_contact",
    "patient:claim",
    "appointment:request",
    "prescription:read",
    "prescription:pdf",
    "dose:log_own",
    "resource:read_published",
  ]),
  BHW: new Set([
    "patient:search",
    "patient:create_walkin",
    "patient:read",
    "patient:update_clinical",
    "patient:update_contact",
    "patient:issue_claim_code",
    "referral:create",
    "appointment:request",
    "appointment:manage",
    "prescription:read",
    "prescription:pdf",
    "resource:read_published",
  ]),
  PROFESSIONAL: new Set([
    "patient:search",
    "patient:read",
    "patient:update_clinical",
    "patient:update_contact",
    "referral:create",
    "slot:manage_own",
    "appointment:manage",
    "consultation:create",
    "prescription:issue",
    "prescription:read",
    "prescription:pdf",
    "resource:read_published",
    "resource:write",
  ]),
  ADMIN: new Set([
    "resource:read_published",
    "resource:write",
    "admin:manage_users",
    "admin:read_audit_logs",
    "admin:read_health",
  ]),
};

const OWNERSHIP_REQUIRED_FOR_CITIZEN: ReadonlySet<PermissionAction> = new Set([
  "patient:read",
  "patient:update_contact",
  "prescription:read",
  "prescription:pdf",
  "dose:log_own",
]);

export function canPerformAction(
  actor: ActorContext,
  action: PermissionAction,
  targetOwnerUserId?: string | null
): boolean {
  if (actor.status !== "ACTIVE") {
    return false;
  }

  const allowed = ROLE_ACTIONS[actor.role];
  if (!allowed.has(action)) {
    return false;
  }

  if (actor.role === "CITIZEN" && OWNERSHIP_REQUIRED_FOR_CITIZEN.has(action)) {
    return Boolean(targetOwnerUserId && targetOwnerUserId === actor.userId);
  }

  return true;
}

export function assertAuthorized(
  actor: ActorContext,
  action: PermissionAction,
  targetOwnerUserId?: string | null
): void {
  if (!canPerformAction(actor, action, targetOwnerUserId)) {
    throw new ForbiddenError(
      `Role ${actor.role} is not authorized to perform ${action}`
    );
  }
}
