import { transitionAppointmentStatus } from "@/core/appointments/state-machine";
import { assertAuthorized, type ActorContext } from "@/core/auth/rbac";
import { ConflictError, NotFoundError, ValidationError } from "@/core/errors";
import { db } from "@/lib/db";
import { isUniqueConstraintError } from "@/lib/db-errors";
import { recordAuditEvent } from "@/modules/audit/service";
import { resolvePatientReadScope } from "@/modules/patients/scope";
import {
  issuePrescriptionInTx,
  withPrescriptionReferenceRetry,
} from "@/modules/prescriptions/service";
import type {
  CreateConsultationInput,
  ListConsultationsQuery,
} from "@/modules/consultations/schemas";

const CONSULTATION_SELECT = {
  id: true,
  appointmentId: true,
  patientId: true,
  professionalId: true,
  bpSystolic: true,
  bpDiastolic: true,
  tempC: true,
  heartRate: true,
  weightKg: true,
  heightCm: true,
  chiefComplaint: true,
  diagnosis: true,
  clinicalNotes: true,
  createdAt: true,
  patient: {
    select: {
      id: true,
      patientCode: true,
      fullName: true,
      allergies: true,
      chronicConditions: true,
    },
  },
  professional: {
    select: {
      id: true,
      fullName: true,
    },
  },
  prescriptions: {
    select: {
      id: true,
      referenceCode: true,
      status: true,
      issuedAt: true,
      expiresAt: true,
      notes: true,
      items: {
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
    },
  },
} as const;

export async function createConsultation(
  actor: ActorContext,
  input: CreateConsultationInput,
  meta: { ipAddress: string | null }
) {
  assertAuthorized(actor, "consultation:create");
  if (input.prescription) {
    assertAuthorized(actor, "prescription:issue");
  }

  const now = new Date();

  try {
    const result = await withPrescriptionReferenceRetry(() =>
      db.$transaction(async (tx) => {
      const patient = await tx.patientProfile.findUnique({
        where: { id: input.patientId },
        select: { id: true, patientCode: true },
      });

      if (!patient) {
        throw new NotFoundError("Patient profile not found");
      }

      if (input.appointmentId) {
        const appointment = await tx.appointment.findUnique({
          where: { id: input.appointmentId },
          select: {
            id: true,
            patientId: true,
            status: true,
            consultation: { select: { id: true } },
          },
        });

        if (!appointment) {
          throw new NotFoundError("Appointment not found");
        }
        if (appointment.patientId !== patient.id) {
          throw new ValidationError("Appointment does not belong to this patient");
        }
        if (appointment.consultation) {
          throw new ConflictError("Appointment already has a consultation record");
        }

        if (input.completeAppointment) {
          transitionAppointmentStatus(appointment.status, "COMPLETED", {
            hasConsultation: true,
          });
        }
      }

      const consultation = await tx.consultation.create({
        data: {
          appointmentId: input.appointmentId ?? null,
          patientId: patient.id,
          professionalId: actor.userId,
          bpSystolic: input.bpSystolic ?? null,
          bpDiastolic: input.bpDiastolic ?? null,
          tempC: input.tempC ?? null,
          heartRate: input.heartRate ?? null,
          weightKg: input.weightKg ?? null,
          heightCm: input.heightCm ?? null,
          chiefComplaint: input.chiefComplaint,
          diagnosis: input.diagnosis,
          clinicalNotes: input.clinicalNotes,
        },
        select: { id: true },
      });

      if (input.appointmentId && input.completeAppointment) {
        await tx.appointment.update({
          where: { id: input.appointmentId },
          data: { status: "COMPLETED" },
        });
      }

      await recordAuditEvent(tx, {
        actorId: actor.userId,
        actorRole: actor.role,
        action: "CONSULTATION_CREATED",
        resourceType: "Consultation",
        resourceId: consultation.id,
        metadata: {
          patientId: patient.id,
          patientCode: patient.patientCode,
          appointmentId: input.appointmentId ?? null,
        },
        ipAddress: meta.ipAddress,
      });

      if (input.prescription) {
        await issuePrescriptionInTx(tx, {
          consultationId: consultation.id,
          patientId: patient.id,
          patientCode: patient.patientCode,
          professionalId: actor.userId,
          actor,
          expiresAt: input.prescription.expiresAt,
          notes: input.prescription.notes,
          items: input.prescription.items,
          ipAddress: meta.ipAddress,
          now,
        });
      }

      return tx.consultation.findUniqueOrThrow({
        where: { id: consultation.id },
        select: CONSULTATION_SELECT,
      });
    })
    );

    return { consultation: result };
  } catch (error) {
    if (isUniqueConstraintError(error, "appointmentId")) {
      throw new ConflictError("Appointment already has a consultation record");
    }
    throw error;
  }
}

export async function listConsultations(
  actor: ActorContext,
  query: ListConsultationsQuery,
  meta: { ipAddress: string | null }
) {
  const scope = await resolvePatientReadScope(
    actor,
    "consultation:read",
    query.patientId
  );
  if (scope.kind === "unlinked-citizen") {
    return { consultations: [] };
  }
  if (scope.kind === "citizen") {
    const consultations = await db.consultation.findMany({
      where: { patientId: scope.patientId },
      orderBy: { createdAt: "desc" },
      take: 50,
      select: CONSULTATION_SELECT,
    });

    return { consultations };
  }

  const consultations = await db.consultation.findMany({
    where: query.patientId ? { patientId: query.patientId } : undefined,
    orderBy: { createdAt: "desc" },
    take: 50,
    select: CONSULTATION_SELECT,
  });

  if (query.patientId) {
    await recordAuditEvent(db, {
      actorId: actor.userId,
      actorRole: actor.role,
      action: "PATIENT_RECORD_VIEWED",
      resourceType: "PatientProfile",
      resourceId: query.patientId,
      metadata: { scope: "consultations" },
      ipAddress: meta.ipAddress,
    });
  }

  return { consultations };
}
