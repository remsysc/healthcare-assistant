import {
  assertAuthorized,
  assertRoleAuthorized,
  type ActorContext,
  type PermissionAction,
} from "@/core/auth/rbac";
import { ForbiddenError, ValidationError } from "@/core/errors";

export type PatientReadScope =
  | { kind: "unlinked-citizen" }
  | { kind: "citizen"; patientId: string }
  | { kind: "staff"; patientId: string | undefined };

export function evaluatePatientReadScope(
  actor: ActorContext,
  action: PermissionAction,
  ownProfile: { id: string; userId: string | null } | null,
  requestedPatientId?: string
): PatientReadScope {
  assertRoleAuthorized(actor, action);

  if (actor.role !== "CITIZEN") {
    return { kind: "staff", patientId: requestedPatientId };
  }

  if (!ownProfile) {
    if (requestedPatientId) {
      assertAuthorized(actor, action, null);
    }
    assertAuthorized(actor, action, actor.userId);
    return { kind: "unlinked-citizen" };
  }

  if (requestedPatientId && requestedPatientId !== ownProfile.id) {
    assertAuthorized(actor, action, null);
  }

  assertAuthorized(actor, action, ownProfile.userId);
  return { kind: "citizen", patientId: ownProfile.id };
}

export function evaluateRequiredCitizenPatientId(
  actor: ActorContext,
  ownProfileId: string | null,
  requestedPatientId?: string,
  messages?: {
    unlinked?: string;
    foreign?: string;
  }
): string {
  if (actor.status !== "ACTIVE" || actor.role !== "CITIZEN") {
    throw new ForbiddenError(
      `Role ${actor.role} is not authorized to act as a citizen patient`
    );
  }

  if (!ownProfileId) {
    throw new ValidationError(
      messages?.unlinked ??
        "Link or claim a patient profile before performing this action"
    );
  }

  if (requestedPatientId && requestedPatientId !== ownProfileId) {
    throw new ForbiddenError(
      messages?.foreign ?? "Citizens can only act on their own patient profile"
    );
  }

  return ownProfileId;
}
