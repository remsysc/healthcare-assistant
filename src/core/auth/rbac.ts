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
  | "referral:read"
  | "referral:update"
  | "slot:read"
  | "slot:manage_own"
  | "appointment:read"
  | "appointment:request"
  | "appointment:manage"
  | "consultation:create"
  | "consultation:read"
  | "prescription:issue"
  | "prescription:read"
  | "prescription:update"
  | "prescription:pdf"
  | "prescription:verify"
  | "medication:read_schedule"
  | "dose:log_own"
  | "notification:manage_own"
  | "push:manage"
  | "resource:read_published"
  | "resource:read_drafts"
  | "resource:write"
  | "stock:manage"
  | "advisory:manage"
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
    "referral:read",
    "slot:read",
    "appointment:read",
    "appointment:request",
    "consultation:read",
    "prescription:read",
    "prescription:pdf",
    "prescription:verify",
    "medication:read_schedule",
    "dose:log_own",
    "notification:manage_own",
    "push:manage",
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
    "referral:read",
    "referral:update",
    "slot:read",
    "appointment:read",
    "appointment:request",
    "appointment:manage",
    "consultation:read",
    "prescription:read",
    "prescription:pdf",
    "prescription:verify",
    "medication:read_schedule",
    "notification:manage_own",
    "push:manage",
    "resource:read_published",
    "stock:manage",
    "advisory:manage",
  ]),
  PROFESSIONAL: new Set([
    "patient:search",
    "patient:read",
    "patient:update_clinical",
    "patient:update_contact",
    "referral:create",
    "referral:read",
    "referral:update",
    "slot:read",
    "slot:manage_own",
    "appointment:read",
    "appointment:manage",
    "consultation:create",
    "consultation:read",
    "prescription:issue",
    "prescription:read",
    "prescription:update",
    "prescription:pdf",
    "prescription:verify",
    "medication:read_schedule",
    "notification:manage_own",
    "push:manage",
    "resource:read_published",
    "resource:read_drafts",
    "resource:write",
  ]),
  ADMIN: new Set([
    "referral:read",
    "slot:read",
    "appointment:read",
    "notification:manage_own",
    "push:manage",
    "resource:read_published",
    "resource:read_drafts",
    "resource:write",
    "stock:manage",
    "advisory:manage",
    "admin:manage_users",
    "admin:read_audit_logs",
    "admin:read_health",
  ]),
};

const OWNERSHIP_REQUIRED_FOR_CITIZEN: ReadonlySet<PermissionAction> = new Set([
  "patient:read",
  "patient:update_contact",
  "referral:read",
  "appointment:read",
  "consultation:read",
  "prescription:read",
  "prescription:pdf",
  "prescription:verify",
  "medication:read_schedule",
  "dose:log_own",
]);

export function canRolePerformAction(
  actor: ActorContext,
  action: PermissionAction
): boolean {
  if (actor.status !== "ACTIVE") {
    return false;
  }

  return ROLE_ACTIONS[actor.role].has(action);
}

export function assertRoleAuthorized(
  actor: ActorContext,
  action: PermissionAction
): void {
  if (!canRolePerformAction(actor, action)) {
    throw new ForbiddenError(
      `Role ${actor.role} is not authorized to perform ${action}`
    );
  }
}

export function canPerformAction(
  actor: ActorContext,
  action: PermissionAction,
  targetOwnerUserId?: string | null
): boolean {
  if (!canRolePerformAction(actor, action)) {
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
