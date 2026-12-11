import type { Prisma } from "@prisma/client";
import QRCode from "qrcode";
import {
  assertAuthorized,
  assertRoleAuthorized,
  type ActorContext,
} from "@/core/auth/rbac";
import { NotFoundError, ValidationError } from "@/core/errors";
import {
  formatPrescriptionReferenceCode,
  isValidPrescriptionReferenceCode,
  normalizePrescriptionReferenceCode,
} from "@/core/prescriptions/reference-code";
import { db } from "@/lib/db";
import { withUniqueConstraintRetry } from "@/lib/db-errors";
import { getEnv } from "@/lib/env";
import { buildPrescriptionPdf } from "@/lib/pdf";
import { recordAuditEvent } from "@/modules/audit/service";
import {
  loadAuthorizedPatientRecord,
  resolvePatientReadScope,
} from "@/modules/patients/scope";
import type {
  ListPrescriptionsQuery,
  UpdatePrescriptionInput,
} from "@/modules/prescriptions/schemas";

const PRESCRIPTION_SELECT = {
  id: true,
  referenceCode: true,
  consultationId: true,
  patientId: true,
  professionalId: true,
  status: true,
  issuedAt: true,
  expiresAt: true,
  notes: true,
  patient: {
    select: {
      id: true,
      userId: true,
      patientCode: true,
      fullName: true,
      birthDate: true,
      sex: true,
      allergies: true,
    },
  },
  professional: {
    select: {
      id: true,
      fullName: true,
    },
  },
  items: {
    orderBy: { medicationName: "asc" },
    select: {
      id: true,
      medicationName: true,
      dosage: true,
      frequency: true,
      scheduleTimes: true,
      startDate: true,
      endDate: true,
      instructions: true,
      reminderEnabled: true,
    },
  },
} as const;

const MAX_PRESCRIPTION_REFERENCE_RETRIES = 3;

async function generateNextPrescriptionReferenceCode(
  tx: Prisma.TransactionClient,
  now: Date
): Promise<string> {
  const year = now.getUTCFullYear();
  const prefix = `RX-${year}-`;
  const latest = await tx.prescription.findFirst({
    where: { referenceCode: { startsWith: prefix } },
    orderBy: { referenceCode: "desc" },
    select: { referenceCode: true },
  });

  if (!latest) {
    return formatPrescriptionReferenceCode(year, 1);
  }

  const suffix = Number(latest.referenceCode.slice(prefix.length));
  const nextSequence = Number.isInteger(suffix) && suffix >= 1 ? suffix + 1 : 1;
  return formatPrescriptionReferenceCode(year, nextSequence);
}

export function withPrescriptionReferenceRetry<T>(
  operation: () => Promise<T>
): Promise<T> {
  return withUniqueConstraintRetry(
    {
      field: "referenceCode",
      maxAttempts: MAX_PRESCRIPTION_REFERENCE_RETRIES,
      exhaustedMessage: "Unable to allocate a unique prescription reference code",
    },
    operation
  );
}

export interface IssuePrescriptionTxInput {
  consultationId: string;
  patientId: string;
  patientCode: string;
  professionalId: string;
  actor: ActorContext;
  notes?: string | null;
  expiresAt?: Date | null;
  items: Array<{
    medicationName: string;
    dosage: string;
    frequency: string;
    scheduleTimes: string[];
    startDate: Date;
    endDate?: Date | null;
    instructions?: string | null;
    reminderEnabled?: boolean;
  }>;
  ipAddress: string | null;
  now: Date;
}

export async function issuePrescriptionInTx(
  tx: Prisma.TransactionClient,
  input: IssuePrescriptionTxInput
) {
  const referenceCode = await generateNextPrescriptionReferenceCode(tx, input.now);
  const createdRx = await tx.prescription.create({
    data: {
      referenceCode,
      consultationId: input.consultationId,
      patientId: input.patientId,
      professionalId: input.professionalId,
      status: "ACTIVE",
      expiresAt: input.expiresAt ?? null,
      notes: input.notes ?? null,
      items: {
        create: input.items.map((item) => ({
          medicationName: item.medicationName,
          dosage: item.dosage,
          frequency: item.frequency,
          scheduleTimes: item.scheduleTimes,
          startDate: item.startDate,
          endDate: item.endDate ?? null,
          instructions: item.instructions ?? null,
          reminderEnabled: item.reminderEnabled ?? true,
        })),
      },
    },
    select: { id: true, referenceCode: true },
  });

  await recordAuditEvent(tx, {
    actorId: input.actor.userId,
    actorRole: input.actor.role,
    action: "PRESCRIPTION_ISSUED",
    resourceType: "Prescription",
    resourceId: createdRx.id,
    metadata: {
      referenceCode: createdRx.referenceCode,
      patientId: input.patientId,
      patientCode: input.patientCode,
      itemCount: input.items.length,
    },
    ipAddress: input.ipAddress,
  });

  return createdRx;
}

export async function listPrescriptions(
  actor: ActorContext,
  query: ListPrescriptionsQuery
) {
  const scope = await resolvePatientReadScope(
    actor,
    "prescription:read",
    query.patientId
  );
  if (scope.kind === "unlinked-citizen") {
    return { prescriptions: [] };
  }
  if (scope.kind === "citizen") {
    const prescriptions = await db.prescription.findMany({
      where: { patientId: scope.patientId },
      orderBy: { issuedAt: "desc" },
      select: PRESCRIPTION_SELECT,
    });

    return { prescriptions };
  }

  const prescriptions = await db.prescription.findMany({
    where: query.patientId ? { patientId: query.patientId } : undefined,
    orderBy: { issuedAt: "desc" },
    take: 50,
    select: PRESCRIPTION_SELECT,
  });

  return { prescriptions };
}

export async function getPrescriptionById(
  actor: ActorContext,
  prescriptionId: string,
  meta: { ipAddress: string | null }
) {
  const prescription = await loadAuthorizedPatientRecord({
    actor,
    action: "prescription:read",
    notFoundMessage: "Prescription not found",
    getOwnerUserId: (item) => item.patient.userId,
    load: () =>
      db.prescription.findUnique({
        where: { id: prescriptionId },
        select: PRESCRIPTION_SELECT,
      }),
  });

  await recordAuditEvent(db, {
    actorId: actor.userId,
    actorRole: actor.role,
    action: "PRESCRIPTION_VIEWED",
    resourceType: "Prescription",
    resourceId: prescription.id,
    metadata: {
      referenceCode: prescription.referenceCode,
      patientCode: prescription.patient.patientCode,
    },
    ipAddress: meta.ipAddress,
  });

  return { prescription };
}

export async function verifyPrescriptionByReferenceCode(
  actor: ActorContext,
  rawReferenceCode: string,
  meta: { ipAddress: string | null }
) {
  assertRoleAuthorized(actor, "prescription:verify");

  const referenceCode = normalizePrescriptionReferenceCode(rawReferenceCode);
  if (!isValidPrescriptionReferenceCode(referenceCode)) {
    throw new ValidationError("Reference code must match RX-YYYY-NNNNNN");
  }

  const prescription = await loadAuthorizedPatientRecord({
    actor,
    action: "prescription:verify",
    notFoundMessage: "Prescription not found",
    getOwnerUserId: (item) => item.patient.userId,
    load: () =>
      db.prescription.findUnique({
        where: { referenceCode },
        select: PRESCRIPTION_SELECT,
      }),
  });

  await recordAuditEvent(db, {
    actorId: actor.userId,
    actorRole: actor.role,
    action: "PRESCRIPTION_VERIFIED",
    resourceType: "Prescription",
    resourceId: prescription.id,
    metadata: {
      referenceCode: prescription.referenceCode,
      status: prescription.status,
    },
    ipAddress: meta.ipAddress,
  });

  return {
    authentic: true,
    prescription: {
      id: prescription.id,
      referenceCode: prescription.referenceCode,
      status: prescription.status,
      issuedAt: prescription.issuedAt,
      expiresAt: prescription.expiresAt,
      notes: prescription.notes,
      patient: {
        patientCode: prescription.patient.patientCode,
        fullName: prescription.patient.fullName,
      },
      professional: prescription.professional,
      items: prescription.items,
    },
  };
}

export async function exportPrescriptionPdf(
  actor: ActorContext,
  prescriptionId: string,
  meta: { ipAddress: string | null }
): Promise<{
  filename: string;
  referenceCode: string;
  bytes: Uint8Array;
}> {
  const prescription = await loadAuthorizedPatientRecord({
    actor,
    action: "prescription:pdf",
    notFoundMessage: "Prescription not found",
    getOwnerUserId: (item) => item.patient.userId,
    load: () =>
      db.prescription.findUnique({
        where: { id: prescriptionId },
        select: PRESCRIPTION_SELECT,
      }),
  });

  assertAuthorized(actor, "prescription:pdf", prescription.patient.userId);

  const baseUrl = getEnv().APP_URL.replace(/\/+$/, "");
  const verificationUrl = `${baseUrl}/prescriptions/verify/${prescription.referenceCode}`;
  const qrPngBytes = await QRCode.toBuffer(verificationUrl, {
    type: "png",
    width: 140,
    margin: 1,
  });

  const bytes = await buildPrescriptionPdf({
    referenceCode: prescription.referenceCode,
    status: prescription.status,
    issuedAt: prescription.issuedAt,
    expiresAt: prescription.expiresAt,
    notes: prescription.notes,
    patient: prescription.patient,
    professional: prescription.professional,
    items: prescription.items,
    verificationUrl,
    qrPngBytes: new Uint8Array(qrPngBytes),
  });

  await recordAuditEvent(db, {
    actorId: actor.userId,
    actorRole: actor.role,
    action: "PRESCRIPTION_PDF_EXPORTED",
    resourceType: "Prescription",
    resourceId: prescription.id,
    metadata: {
      referenceCode: prescription.referenceCode,
      patientCode: prescription.patient.patientCode,
    },
    ipAddress: meta.ipAddress,
  });

  return {
    filename: `${prescription.referenceCode}.pdf`,
    referenceCode: prescription.referenceCode,
    bytes,
  };
}

export async function updatePrescription(
  actor: ActorContext,
  prescriptionId: string,
  input: UpdatePrescriptionInput,
  meta: { ipAddress: string | null }
) {
  assertAuthorized(actor, "prescription:update");

  const existing = await db.prescription.findUnique({
    where: { id: prescriptionId },
    select: { id: true, referenceCode: true, status: true },
  });

  if (!existing) {
    throw new NotFoundError("Prescription not found");
  }

  const prescription = await db.$transaction(async (tx) => {
    const updated = await tx.prescription.update({
      where: { id: existing.id },
      data: {
        ...(input.status !== undefined ? { status: input.status } : {}),
        ...(input.notes !== undefined ? { notes: input.notes } : {}),
        ...(input.expiresAt !== undefined ? { expiresAt: input.expiresAt } : {}),
      },
      select: PRESCRIPTION_SELECT,
    });

    await recordAuditEvent(tx, {
      actorId: actor.userId,
      actorRole: actor.role,
      action: "PRESCRIPTION_UPDATED",
      resourceType: "Prescription",
      resourceId: updated.id,
      metadata: {
        referenceCode: updated.referenceCode,
        previousStatus: existing.status,
        status: updated.status,
      },
      ipAddress: meta.ipAddress,
    });

    return updated;
  });

  return { prescription };
}
