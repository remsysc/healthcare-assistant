import { assertAuthorized, type ActorContext } from "@/core/auth/rbac";
import { NotFoundError } from "@/core/errors";
import { db } from "@/lib/db";
import { recordAuditEvent } from "@/modules/audit/service";
import type {
  CreateReferralInput,
  ListReferralsQuery,
  UpdateReferralInput,
} from "@/modules/referrals/schemas";

const REFERRAL_SELECT = {
  id: true,
  patientId: true,
  reason: true,
  targetFacility: true,
  status: true,
  createdAt: true,
  updatedAt: true,
  patient: {
    select: {
      id: true,
      patientCode: true,
      fullName: true,
    },
  },
  createdBy: {
    select: {
      id: true,
      fullName: true,
      role: true,
    },
  },
} as const;

export async function createReferral(
  actor: ActorContext,
  input: CreateReferralInput,
  meta: { ipAddress: string | null }
) {
  assertAuthorized(actor, "referral:create");

  const patient = await db.patientProfile.findUnique({
    where: { id: input.patientId },
    select: { id: true, patientCode: true },
  });

  if (!patient) {
    throw new NotFoundError("Patient profile not found");
  }

  const referral = await db.$transaction(async (tx) => {
    const created = await tx.referral.create({
      data: {
        patientId: patient.id,
        createdById: actor.userId,
        reason: input.reason,
        targetFacility: input.targetFacility,
      },
      select: REFERRAL_SELECT,
    });

    await recordAuditEvent(tx, {
      actorId: actor.userId,
      actorRole: actor.role,
      action: "REFERRAL_CREATED",
      resourceType: "Referral",
      resourceId: created.id,
      metadata: {
        patientId: patient.id,
        patientCode: patient.patientCode,
        targetFacility: input.targetFacility,
      },
      ipAddress: meta.ipAddress,
    });

    return created;
  });

  return { referral };
}

export async function listReferrals(
  actor: ActorContext,
  query: ListReferralsQuery
) {
  if (actor.role === "CITIZEN") {
    const ownPatient = await db.patientProfile.findUnique({
      where: { userId: actor.userId },
      select: { id: true, userId: true },
    });

    if (!ownPatient) {
      if (query.patientId) {
        assertAuthorized(actor, "referral:read", null);
      }
      assertAuthorized(actor, "referral:read", actor.userId);
      return { referrals: [] };
    }

    if (query.patientId && query.patientId !== ownPatient.id) {
      assertAuthorized(actor, "referral:read", null);
    }

    assertAuthorized(actor, "referral:read", ownPatient.userId);

    const referrals = await db.referral.findMany({
      where: {
        patientId: ownPatient.id,
        ...(query.status ? { status: query.status } : {}),
      },
      orderBy: { createdAt: "desc" },
      select: REFERRAL_SELECT,
    });

    return { referrals };
  }

  assertAuthorized(actor, "referral:read");

  const referrals = await db.referral.findMany({
    where: {
      ...(query.patientId ? { patientId: query.patientId } : {}),
      ...(query.status ? { status: query.status } : {}),
    },
    orderBy: { createdAt: "desc" },
    take: 50,
    select: REFERRAL_SELECT,
  });

  return { referrals };
}

export async function updateReferralStatus(
  actor: ActorContext,
  referralId: string,
  input: UpdateReferralInput,
  meta: { ipAddress: string | null }
) {
  assertAuthorized(actor, "referral:update");

  const existing = await db.referral.findUnique({
    where: { id: referralId },
    select: { id: true, status: true },
  });

  if (!existing) {
    throw new NotFoundError("Referral not found");
  }

  const referral = await db.$transaction(async (tx) => {
    const updated = await tx.referral.update({
      where: { id: referralId },
      data: { status: input.status },
      select: REFERRAL_SELECT,
    });

    await recordAuditEvent(tx, {
      actorId: actor.userId,
      actorRole: actor.role,
      action: "REFERRAL_UPDATED",
      resourceType: "Referral",
      resourceId: updated.id,
      metadata: {
        previousStatus: existing.status,
        status: updated.status,
      },
      ipAddress: meta.ipAddress,
    });

    return updated;
  });

  return { referral };
}
