import {
  assertAuthorized,
  type ActorContext,
  type PermissionAction,
} from "@/core/auth/rbac";
import { ForbiddenError, ValidationError } from "@/core/errors";
import { db } from "@/lib/db";

export type PatientReadScope =
  | { kind: "unlinked-citizen" }
  | { kind: "citizen"; patientId: string }
  | { kind: "staff"; patientId: string | undefined };

export async function resolvePatientReadScope(
  actor: ActorContext,
  action: PermissionAction,
  requestedPatientId?: string
): Promise<PatientReadScope> {
  if (actor.role !== "CITIZEN") {
    assertAuthorized(actor, action);
    return { kind: "staff", patientId: requestedPatientId };
  }

  const ownProfile = await db.patientProfile.findUnique({
    where: { userId: actor.userId },
    select: { id: true, userId: true },
  });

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

export async function resolveRequiredCitizenPatientId(
  actor: ActorContext,
  requestedPatientId?: string,
  messages?: {
    unlinked?: string;
    foreign?: string;
  }
): Promise<string> {
  const ownProfile = await db.patientProfile.findUnique({
    where: { userId: actor.userId },
    select: { id: true },
  });

  if (!ownProfile) {
    throw new ValidationError(
      messages?.unlinked ??
        "Link or claim a patient profile before performing this action"
    );
  }

  if (requestedPatientId && requestedPatientId !== ownProfile.id) {
    throw new ForbiddenError(
      messages?.foreign ?? "Citizens can only act on their own patient profile"
    );
  }

  return ownProfile.id;
}
