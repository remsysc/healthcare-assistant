import QRCode from "qrcode";
import { assertAuthorized, type ActorContext } from "@/core/auth/rbac";
import { NotFoundError, ValidationError } from "@/core/errors";
import {
  isValidPrescriptionReferenceCode,
  normalizePrescriptionReferenceCode,
} from "@/core/prescriptions/reference-code";
import { db } from "@/lib/db";
import { getEnv } from "@/lib/env";
import { buildPrescriptionPdf } from "@/lib/pdf";
import { recordAuditEvent } from "@/modules/audit/service";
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

export async function listPrescriptions(
  actor: ActorContext,
  query: ListPrescriptionsQuery
) {
  if (actor.role === "CITIZEN") {
    const ownProfile = await db.patientProfile.findUnique({
      where: { userId: actor.userId },
      select: { id: true, userId: true },
    });

    if (!ownProfile) {
      if (query.patientId) {
        assertAuthorized(actor, "prescription:read", null);
      }
      assertAuthorized(actor, "prescription:read", actor.userId);
      return { prescriptions: [] };
    }

    if (query.patientId && query.patientId !== ownProfile.id) {
      assertAuthorized(actor, "prescription:read", null);
    }

    assertAuthorized(actor, "prescription:read", ownProfile.userId);

    const prescriptions = await db.prescription.findMany({
      where: { patientId: ownProfile.id },
      orderBy: { issuedAt: "desc" },
      select: PRESCRIPTION_SELECT,
    });

    return { prescriptions };
  }

  assertAuthorized(actor, "prescription:read");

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
  if (actor.role !== "CITIZEN") {
    assertAuthorized(actor, "prescription:read");
  }

  const prescription = await db.prescription.findUnique({
    where: { id: prescriptionId },
    select: PRESCRIPTION_SELECT,
  });

  if (!prescription) {
    throw new NotFoundError("Prescription not found");
  }

  assertAuthorized(actor, "prescription:read", prescription.patient.userId);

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
  if (actor.role !== "CITIZEN") {
    assertAuthorized(actor, "prescription:verify");
  }

  const referenceCode = normalizePrescriptionReferenceCode(rawReferenceCode);
  if (!isValidPrescriptionReferenceCode(referenceCode)) {
    throw new ValidationError("Reference code must match RX-YYYY-NNNNNN");
  }

  const prescription = await db.prescription.findUnique({
    where: { referenceCode },
    select: PRESCRIPTION_SELECT,
  });

  if (!prescription) {
    throw new NotFoundError("Prescription not found");
  }

  assertAuthorized(actor, "prescription:verify", prescription.patient.userId);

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
  if (actor.role !== "CITIZEN") {
    assertAuthorized(actor, "prescription:pdf");
  }

  const prescription = await db.prescription.findUnique({
    where: { id: prescriptionId },
    select: PRESCRIPTION_SELECT,
  });

  if (!prescription) {
    throw new NotFoundError("Prescription not found");
  }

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
