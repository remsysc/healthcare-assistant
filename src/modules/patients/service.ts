import type { Prisma, Sex, UserRole } from "@prisma/client";
import { assertAuthorized, type ActorContext } from "@/core/auth/rbac";
import { ConflictError, NotFoundError, ValidationError } from "@/core/errors";
import {
  assertCanIssueClaimCode,
  assertPatientClaimable,
  computeClaimCodeExpiry,
} from "@/core/patients/claim-policy";
import { formatPatientCode } from "@/core/patients/patient-code";
import { db } from "@/lib/db";
import { isUniqueConstraintError, withUniqueConstraintRetry } from "@/lib/db-errors";
import { recordAuditEvent } from "@/modules/audit/service";
import { hashPassword, verifyPassword } from "@/modules/auth/password";
import { loadAuthorizedPatientRecord } from "@/modules/patients/scope";
import { getPatientAdherenceMetrics } from "@/modules/reminders/service";
import { generateClaimCode } from "@/modules/patients/code-generator";
import {
  PATIENT_CLINICAL_FIELDS,
  type ClaimPatientInput,
  type CreateWalkInPatientInput,
  type UpdatePatientInput,
} from "@/modules/patients/schemas";
import {
  PATIENT_DETAIL_CONSULTATION_SELECT,
  PATIENT_DETAIL_PRESCRIPTION_SELECT,
  PATIENT_DETAIL_REFERRAL_SELECT,
  PUBLIC_PATIENT_SELECT,
  type ClaimCodeIssueResult,
  type PatientDetailResult,
  type PatientRequestMeta,
  type PublicPatientProfile,
  type WalkInRegistrationResult,
} from "@/modules/patients/types";

const MAX_PATIENT_CODE_RETRIES = 3;

async function generateNextPatientCode(
  tx: Prisma.TransactionClient,
  now: Date
): Promise<string> {
  const year = now.getUTCFullYear();
  const prefix = `BHC-${year}-`;
  const latest = await tx.patientProfile.findFirst({
    where: { patientCode: { startsWith: prefix } },
    orderBy: { patientCode: "desc" },
    select: { patientCode: true },
  });

  if (!latest) {
    return formatPatientCode(year, 1);
  }

  const suffix = Number(latest.patientCode.slice(prefix.length));
  const nextSequence = Number.isInteger(suffix) && suffix >= 1 ? suffix + 1 : 1;
  return formatPatientCode(year, nextSequence);
}

export function withPatientCodeRetry<T>(operation: () => Promise<T>): Promise<T> {
  return withUniqueConstraintRetry(
    {
      field: "patientCode",
      maxAttempts: MAX_PATIENT_CODE_RETRIES,
      exhaustedMessage: "Unable to allocate a unique patient code",
    },
    operation
  );
}

export interface CreatePatientProfileTxInput {
  userId: string | null;
  fullName: string;
  birthDate: Date;
  sex: Sex;
  phone?: string | null;
  address?: string | null;
  bloodType?: string | null;
  allergies?: string[];
  chronicConditions?: string[];
  emergencyContactName?: string | null;
  emergencyContactPhone?: string | null;
  claimCodeHash?: string | null;
  claimCodeExpiresAt?: Date | null;
  createdById: string;
  actorId: string;
  actorRole: UserRole;
  auditMetadata: Record<string, unknown>;
  ipAddress: string | null;
  now: Date;
}

export async function createPatientProfileInTx(
  tx: Prisma.TransactionClient,
  input: CreatePatientProfileTxInput
): Promise<PublicPatientProfile> {
  const patientCode = await generateNextPatientCode(tx, input.now);
  const created = await tx.patientProfile.create({
    data: {
      userId: input.userId,
      patientCode,
      fullName: input.fullName,
      birthDate: input.birthDate,
      sex: input.sex,
      phone: input.phone ?? null,
      address: input.address ?? null,
      bloodType: input.bloodType ?? null,
      allergies: input.allergies ?? [],
      chronicConditions: input.chronicConditions ?? [],
      emergencyContactName: input.emergencyContactName ?? null,
      emergencyContactPhone: input.emergencyContactPhone ?? null,
      claimCodeHash: input.claimCodeHash ?? null,
      claimCodeExpiresAt: input.claimCodeExpiresAt ?? null,
      createdById: input.createdById,
    },
    select: PUBLIC_PATIENT_SELECT,
  });

  await recordAuditEvent(tx, {
    actorId: input.actorId,
    actorRole: input.actorRole,
    action: "PATIENT_CREATED",
    resourceType: "PatientProfile",
    resourceId: created.id,
    metadata: {
      patientCode: created.patientCode,
      ...input.auditMetadata,
    },
    ipAddress: input.ipAddress,
  });

  return created;
}

export async function createWalkInPatient(
  actor: ActorContext,
  input: CreateWalkInPatientInput,
  meta: PatientRequestMeta
): Promise<WalkInRegistrationResult> {
  assertAuthorized(actor, "patient:create_walkin");

  const claimCode = generateClaimCode();
  const claimCodeHash = await hashPassword(claimCode);
  const now = new Date();
  const claimCodeExpiresAt = computeClaimCodeExpiry(now);

  const patient = await withPatientCodeRetry(() =>
    db.$transaction(async (tx) => {
      const created = await createPatientProfileInTx(tx, {
        userId: null,
        fullName: input.fullName,
        birthDate: input.birthDate,
        sex: input.sex,
        phone: input.phone,
        address: input.address,
        bloodType: input.bloodType,
        allergies: input.allergies,
        chronicConditions: input.chronicConditions,
        emergencyContactName: input.emergencyContactName,
        emergencyContactPhone: input.emergencyContactPhone,
        claimCodeHash,
        claimCodeExpiresAt,
        createdById: actor.userId,
        actorId: actor.userId,
        actorRole: actor.role,
        auditMetadata: { walkIn: true },
        ipAddress: meta.ipAddress,
        now,
      });

      await recordAuditEvent(tx, {
        actorId: actor.userId,
        actorRole: actor.role,
        action: "CLAIM_CODE_ISSUED",
        resourceType: "PatientProfile",
        resourceId: created.id,
        metadata: {
          patientCode: created.patientCode,
          expiresAt: claimCodeExpiresAt.toISOString(),
          initial: true,
        },
        ipAddress: meta.ipAddress,
      });

      return created;
    })
  );

  return { patient, claimCode, claimCodeExpiresAt };
}

export async function getPatientDetail(
  actor: ActorContext,
  patientId: string,
  meta: PatientRequestMeta
): Promise<PatientDetailResult> {
  const record = await loadAuthorizedPatientRecord({
    actor,
    action: "patient:read",
    notFoundMessage: "Patient profile not found",
    getOwnerUserId: (item) => item.userId,
    load: () =>
      db.patientProfile.findUnique({
        where: { id: patientId },
        select: {
          ...PUBLIC_PATIENT_SELECT,
          consultations: {
            orderBy: { createdAt: "desc" },
            select: PATIENT_DETAIL_CONSULTATION_SELECT,
          },
          prescriptions: {
            orderBy: { issuedAt: "desc" },
            select: PATIENT_DETAIL_PRESCRIPTION_SELECT,
          },
          referrals: {
            orderBy: { createdAt: "desc" },
            select: PATIENT_DETAIL_REFERRAL_SELECT,
          },
        },
      }),
  });

  const { consultations, prescriptions, referrals, ...patient } = record;

  await recordAuditEvent(db, {
    actorId: actor.userId,
    actorRole: actor.role,
    action: "PATIENT_RECORD_VIEWED",
    resourceType: "PatientProfile",
    resourceId: patient.id,
    metadata: { patientCode: patient.patientCode },
    ipAddress: meta.ipAddress,
  });

  if (actor.role === "BHW" || actor.role === "PROFESSIONAL") {
    const adherence = await getPatientAdherenceMetrics(patient.id);
    await recordAuditEvent(db, {
      actorId: actor.userId,
      actorRole: actor.role,
      action: "ADHERENCE_SUMMARY_VIEWED",
      resourceType: "PatientProfile",
      resourceId: patient.id,
      metadata: {
        patientCode: patient.patientCode,
        adherence7dRate: adherence.adherence7d.adherenceRate,
        adherence30dRate: adherence.adherence30d.adherenceRate,
      },
      ipAddress: meta.ipAddress,
    });

    return {
      patient,
      consultations,
      prescriptions,
      referrals,
      adherence,
    };
  }

  return {
    patient,
    consultations,
    prescriptions,
    referrals,
  };
}

function buildUpdateData(input: UpdatePatientInput): Prisma.PatientProfileUpdateInput {
  const data: Prisma.PatientProfileUpdateInput = {};
  if (input.fullName !== undefined) data.fullName = input.fullName;
  if (input.birthDate !== undefined) data.birthDate = input.birthDate;
  if (input.sex !== undefined) data.sex = input.sex;
  if (input.phone !== undefined) data.phone = input.phone;
  if (input.address !== undefined) data.address = input.address;
  if (input.bloodType !== undefined) data.bloodType = input.bloodType;
  if (input.allergies !== undefined) data.allergies = input.allergies;
  if (input.chronicConditions !== undefined) {
    data.chronicConditions = input.chronicConditions;
  }
  if (input.emergencyContactName !== undefined) {
    data.emergencyContactName = input.emergencyContactName;
  }
  if (input.emergencyContactPhone !== undefined) {
    data.emergencyContactPhone = input.emergencyContactPhone;
  }
  return data;
}

export async function updatePatientProfile(
  actor: ActorContext,
  patientId: string,
  input: UpdatePatientInput,
  meta: PatientRequestMeta
): Promise<{ patient: PublicPatientProfile }> {
  const hasClinicalFields = PATIENT_CLINICAL_FIELDS.some(
    (field) => input[field] !== undefined
  );
  const requiredAction = hasClinicalFields
    ? "patient:update_clinical"
    : "patient:update_contact";

  const existing = await loadAuthorizedPatientRecord({
    actor,
    action: requiredAction,
    notFoundMessage: "Patient profile not found",
    getOwnerUserId: (item) => item.userId,
    load: () =>
      db.patientProfile.findUnique({
        where: { id: patientId },
        select: { id: true, userId: true, patientCode: true },
      }),
  });

  const updateData = buildUpdateData(input);
  const updatedFields = Object.keys(updateData);

  const patient = await db.$transaction(async (tx) => {
    const updated = await tx.patientProfile.update({
      where: { id: existing.id },
      data: updateData,
      select: PUBLIC_PATIENT_SELECT,
    });

    await recordAuditEvent(tx, {
      actorId: actor.userId,
      actorRole: actor.role,
      action: "PATIENT_RECORD_UPDATED",
      resourceType: "PatientProfile",
      resourceId: existing.id,
      metadata: {
        patientCode: existing.patientCode,
        updatedFields,
      },
      ipAddress: meta.ipAddress,
    });

    return updated;
  });

  return { patient };
}

export async function regenerateClaimCode(
  actor: ActorContext,
  patientId: string,
  meta: PatientRequestMeta
): Promise<ClaimCodeIssueResult> {
  assertAuthorized(actor, "patient:issue_claim_code");

  const existing = await db.patientProfile.findUnique({
    where: { id: patientId },
    select: { id: true, userId: true, patientCode: true },
  });

  if (!existing) {
    throw new NotFoundError("Patient profile not found");
  }

  assertCanIssueClaimCode(existing);

  const claimCode = generateClaimCode();
  const claimCodeHash = await hashPassword(claimCode);
  const now = new Date();
  const claimCodeExpiresAt = computeClaimCodeExpiry(now);

  await db.$transaction(async (tx) => {
    const updated = await tx.patientProfile.updateMany({
      where: { id: existing.id, userId: null },
      data: { claimCodeHash, claimCodeExpiresAt },
    });

    if (updated.count !== 1) {
      throw new ConflictError("Patient profile is already linked to an account");
    }

    await recordAuditEvent(tx, {
      actorId: actor.userId,
      actorRole: actor.role,
      action: "CLAIM_CODE_ISSUED",
      resourceType: "PatientProfile",
      resourceId: existing.id,
      metadata: {
        patientCode: existing.patientCode,
        expiresAt: claimCodeExpiresAt.toISOString(),
        regenerated: true,
      },
      ipAddress: meta.ipAddress,
    });
  });

  return {
    patientId: existing.id,
    patientCode: existing.patientCode,
    claimCode,
    claimCodeExpiresAt,
  };
}

export async function claimPatientProfile(
  actor: ActorContext,
  input: ClaimPatientInput,
  meta: PatientRequestMeta
): Promise<{ patient: PublicPatientProfile }> {
  assertAuthorized(actor, "patient:claim");

  const alreadyLinked = await db.patientProfile.findUnique({
    where: { userId: actor.userId },
    select: { id: true },
  });

  if (alreadyLinked) {
    throw new ConflictError("Your account is already linked to a patient profile");
  }

  const candidate = await db.patientProfile.findUnique({
    where: { patientCode: input.patientCode },
    select: {
      id: true,
      patientCode: true,
      userId: true,
      claimCodeHash: true,
      claimCodeExpiresAt: true,
    },
  });

  if (!candidate) {
    throw new ValidationError("Invalid patient code or claim code");
  }

  const now = new Date();
  assertPatientClaimable(candidate, now);

  const matches = await verifyPassword(
    input.claimCode,
    candidate.claimCodeHash as string
  );
  if (!matches) {
    throw new ValidationError("Invalid patient code or claim code");
  }

  try {
    const patient = await db.$transaction(async (tx) => {
      const existingForUser = await tx.patientProfile.findUnique({
        where: { userId: actor.userId },
        select: { id: true },
      });
      if (existingForUser) {
        throw new ConflictError("Your account is already linked to a patient profile");
      }

      const updated = await tx.patientProfile.updateMany({
        where: {
          id: candidate.id,
          userId: null,
          claimCodeHash: candidate.claimCodeHash,
          claimCodeExpiresAt: { gt: now },
        },
        data: {
          userId: actor.userId,
          claimCodeHash: null,
          claimCodeExpiresAt: null,
        },
      });

      if (updated.count !== 1) {
        throw new ConflictError(
          "Patient profile could not be claimed; it may already be linked or the code was rotated"
        );
      }

      const claimed = await tx.patientProfile.findUniqueOrThrow({
        where: { id: candidate.id },
        select: PUBLIC_PATIENT_SELECT,
      });

      await recordAuditEvent(tx, {
        actorId: actor.userId,
        actorRole: actor.role,
        action: "PATIENT_CLAIMED",
        resourceType: "PatientProfile",
        resourceId: claimed.id,
        metadata: { patientCode: claimed.patientCode },
        ipAddress: meta.ipAddress,
      });

      return claimed;
    });

    return { patient };
  } catch (error) {
    if (isUniqueConstraintError(error, "userId")) {
      throw new ConflictError("Your account is already linked to a patient profile");
    }
    throw error;
  }
}

export async function listRecentPatientsForStaff(
  actor: ActorContext,
  limit = 25
): Promise<PublicPatientProfile[]> {
  assertAuthorized(actor, "patient:search");

  return db.patientProfile.findMany({
    orderBy: { createdAt: "desc" },
    take: limit,
    select: PUBLIC_PATIENT_SELECT,
  });
}

const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export interface PatientSearchMatch extends PublicPatientProfile {
  _count: {
    prescriptions: number;
    consultations: number;
  };
}

export async function searchPatients(
  actor: ActorContext,
  rawQuery: string,
  meta: PatientRequestMeta
): Promise<{ patients: PatientSearchMatch[] }> {
  assertAuthorized(actor, "patient:search");

  const query = rawQuery.trim();
  if (!query) {
    throw new ValidationError("Search query is required");
  }

  const orFilters: Prisma.PatientProfileWhereInput[] = [
    { patientCode: { contains: query, mode: "insensitive" } },
    { fullName: { contains: query, mode: "insensitive" } },
  ];

  if (ISO_DATE_PATTERN.test(query)) {
    const startOfDay = new Date(`${query}T00:00:00.000Z`);
    if (!Number.isNaN(startOfDay.getTime())) {
      const endOfDay = new Date(startOfDay.getTime() + 24 * 60 * 60 * 1000);
      orFilters.push({
        birthDate: {
          gte: startOfDay,
          lt: endOfDay,
        },
      });
    }
  }

  const patients = await db.patientProfile.findMany({
    where: { OR: orFilters },
    orderBy: [{ updatedAt: "desc" }],
    take: 25,
    select: {
      ...PUBLIC_PATIENT_SELECT,
      _count: {
        select: {
          prescriptions: true,
          consultations: true,
        },
      },
    },
  });

  await recordAuditEvent(db, {
    actorId: actor.userId,
    actorRole: actor.role,
    action: "PATIENT_SEARCHED",
    resourceType: "PatientProfile",
    resourceId: "search",
    metadata: { query, resultCount: patients.length },
    ipAddress: meta.ipAddress,
  });

  return { patients };
}

export async function getBhwDashboardSummary(actor: ActorContext) {
  assertAuthorized(actor, "patient:search");

  const [patientCount, unclaimedCount, openReferrals, professionals] =
    await Promise.all([
      db.patientProfile.count(),
      db.patientProfile.count({ where: { userId: null } }),
      db.referral.count({ where: { status: "OPEN" } }),
      db.user.findMany({
        where: { role: "PROFESSIONAL", status: "ACTIVE" },
        select: { id: true, fullName: true },
        orderBy: { fullName: "asc" },
      }),
    ]);

  return { patientCount, unclaimedCount, openReferrals, professionals };
}
