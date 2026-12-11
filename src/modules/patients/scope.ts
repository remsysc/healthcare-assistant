import type { Prisma, PrismaClient } from "@prisma/client";
import {
  evaluatePatientReadScope,
  evaluateRequiredCitizenPatientId,
  type PatientReadScope,
} from "@/core/auth/patient-scope";
import {
  assertAuthorized,
  assertRoleAuthorized,
  type ActorContext,
  type PermissionAction,
} from "@/core/auth/rbac";
import { NotFoundError, ValidationError } from "@/core/errors";
import { db } from "@/lib/db";

export type { PatientReadScope };

type ScopeDbClient = Prisma.TransactionClient | PrismaClient;

export async function resolvePatientReadScope(
  actor: ActorContext,
  action: PermissionAction,
  requestedPatientId?: string
): Promise<PatientReadScope> {
  assertRoleAuthorized(actor, action);

  if (actor.role !== "CITIZEN") {
    return evaluatePatientReadScope(actor, action, null, requestedPatientId);
  }

  const ownProfile = await db.patientProfile.findUnique({
    where: { userId: actor.userId },
    select: { id: true, userId: true },
  });

  return evaluatePatientReadScope(actor, action, ownProfile, requestedPatientId);
}

export async function resolveRequiredCitizenPatientId(
  actor: ActorContext,
  requestedPatientId?: string,
  messages?: {
    unlinked?: string;
    foreign?: string;
  },
  client: ScopeDbClient = db
): Promise<string> {
  const ownProfile = await client.patientProfile.findUnique({
    where: { userId: actor.userId },
    select: { id: true },
  });

  return evaluateRequiredCitizenPatientId(
    actor,
    ownProfile?.id ?? null,
    requestedPatientId,
    messages
  );
}

export async function resolveStaffPatientTarget(
  requestedPatientId: string | undefined,
  options?: {
    client?: ScopeDbClient;
    missingMessage?: string;
  }
): Promise<string> {
  if (!requestedPatientId) {
    throw new ValidationError(
      options?.missingMessage ?? "patientId is required for staff"
    );
  }

  const client = options?.client ?? db;
  const patient = await client.patientProfile.findUnique({
    where: { id: requestedPatientId },
    select: { id: true },
  });

  if (!patient) {
    throw new NotFoundError("Patient profile not found");
  }

  return patient.id;
}

export async function resolveRequiredPatientTarget(
  actor: ActorContext,
  action: PermissionAction,
  requestedPatientId?: string,
  options?: {
    client?: ScopeDbClient;
    missingStaffPatientIdMessage?: string;
    unlinkedCitizenMessage?: string;
    foreignCitizenMessage?: string;
  }
): Promise<{ patientId: string; isCitizen: boolean }> {
  assertRoleAuthorized(actor, action);

  const client = options?.client ?? db;

  if (actor.role === "CITIZEN") {
    const patientId = await resolveRequiredCitizenPatientId(
      actor,
      requestedPatientId,
      {
        unlinked: options?.unlinkedCitizenMessage,
        foreign: options?.foreignCitizenMessage,
      },
      client
    );
    return { patientId, isCitizen: true };
  }

  const patientId = await resolveStaffPatientTarget(requestedPatientId, {
    client,
    missingMessage: options?.missingStaffPatientIdMessage,
  });
  return { patientId, isCitizen: false };
}

export async function loadAuthorizedPatientRecord<T>(params: {
  actor: ActorContext;
  action: PermissionAction;
  load: () => Promise<T | null>;
  getOwnerUserId: (record: T) => string | null | undefined;
  notFoundMessage: string;
}): Promise<T> {
  assertRoleAuthorized(params.actor, params.action);

  const record = await params.load();
  if (!record) {
    throw new NotFoundError(params.notFoundMessage);
  }

  assertAuthorized(params.actor, params.action, params.getOwnerUserId(record));
  return record;
}
