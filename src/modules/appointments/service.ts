import type { AppointmentStatus } from "@prisma/client";
import { transitionAppointmentStatus } from "@/core/appointments/state-machine";
import { assertAuthorized, type ActorContext } from "@/core/auth/rbac";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from "@/core/errors";
import { db } from "@/lib/db";
import { createAppointmentNotification } from "@/modules/notifications/service";
import { isUniqueConstraintError } from "@/modules/patients/code-generator";
import type {
  CreateAppointmentInput,
  CreateSlotInput,
  ListAppointmentsQuery,
  ListSlotsQuery,
  TransitionAppointmentInput,
} from "@/modules/appointments/schemas";

const SLOT_SELECT = {
  id: true,
  professionalId: true,
  startTime: true,
  endTime: true,
  isBooked: true,
  createdAt: true,
  professional: {
    select: {
      id: true,
      fullName: true,
    },
  },
} as const;

const APPOINTMENT_SELECT = {
  id: true,
  patientId: true,
  professionalId: true,
  slotId: true,
  status: true,
  reason: true,
  notes: true,
  scheduledAt: true,
  createdAt: true,
  updatedAt: true,
  patient: {
    select: {
      id: true,
      userId: true,
      patientCode: true,
      fullName: true,
    },
  },
  professional: {
    select: {
      id: true,
      fullName: true,
    },
  },
  slot: {
    select: {
      id: true,
      startTime: true,
      endTime: true,
    },
  },
  consultation: {
    select: {
      id: true,
    },
  },
} as const;

const CITIZEN_TRANSITIONS = new Set<AppointmentStatus>(["CANCELLED", "RESCHEDULED"]);
const BHW_TRANSITIONS = new Set<AppointmentStatus>([
  "CONFIRMED",
  "RESCHEDULED",
  "CANCELLED",
  "NO_SHOW",
]);

export async function listSlots(actor: ActorContext, query: ListSlotsQuery) {
  assertAuthorized(actor, "slot:read");

  const includeBooked =
    query.includeBooked && actor.role === "PROFESSIONAL";

  const slots = await db.availabilitySlot.findMany({
    where: {
      ...(includeBooked ? { professionalId: actor.userId } : { isBooked: false }),
      ...(query.professionalId && !includeBooked
        ? { professionalId: query.professionalId }
        : {}),
      ...(query.from || query.to
        ? {
            startTime: {
              ...(query.from ? { gte: query.from } : {}),
              ...(query.to ? { lte: query.to } : {}),
            },
          }
        : {}),
    },
    orderBy: { startTime: "asc" },
    take: 100,
    select: SLOT_SELECT,
  });

  return { slots };
}

export async function createAvailabilitySlot(
  actor: ActorContext,
  input: CreateSlotInput
) {
  assertAuthorized(actor, "slot:manage_own");

  const overlapping = await db.availabilitySlot.findFirst({
    where: {
      professionalId: actor.userId,
      startTime: { lt: input.endTime },
      endTime: { gt: input.startTime },
    },
    select: { id: true },
  });

  if (overlapping) {
    throw new ConflictError("Availability slot overlaps an existing window");
  }

  const slot = await db.availabilitySlot.create({
    data: {
      professionalId: actor.userId,
      startTime: input.startTime,
      endTime: input.endTime,
    },
    select: SLOT_SELECT,
  });

  return { slot };
}

export async function deleteAvailabilitySlot(
  actor: ActorContext,
  slotId: string
) {
  assertAuthorized(actor, "slot:manage_own");

  const existing = await db.availabilitySlot.findUnique({
    where: { id: slotId },
    select: { id: true, professionalId: true, isBooked: true },
  });

  if (!existing) {
    throw new NotFoundError("Availability slot not found");
  }

  if (existing.professionalId !== actor.userId) {
    throw new ForbiddenError("You can only delete your own availability slots");
  }

  if (existing.isBooked) {
    throw new ConflictError("Cannot delete a booked availability slot");
  }

  await db.availabilitySlot.delete({
    where: { id: existing.id },
  });

  return { deleted: true, id: existing.id };
}

export async function listAppointments(
  actor: ActorContext,
  query: ListAppointmentsQuery
) {
  if (actor.role === "CITIZEN") {
    const ownPatient = await db.patientProfile.findUnique({
      where: { userId: actor.userId },
      select: { id: true, userId: true },
    });

    if (!ownPatient) {
      if (query.patientId) {
        assertAuthorized(actor, "appointment:read", null);
      }
      assertAuthorized(actor, "appointment:read", actor.userId);
      return { appointments: [] };
    }

    if (query.patientId && query.patientId !== ownPatient.id) {
      assertAuthorized(actor, "appointment:read", null);
    }

    assertAuthorized(actor, "appointment:read", ownPatient.userId);

    const appointments = await db.appointment.findMany({
      where: {
        patientId: ownPatient.id,
        ...(query.status ? { status: query.status } : {}),
      },
      orderBy: { scheduledAt: "desc" },
      take: 50,
      select: APPOINTMENT_SELECT,
    });

    return { appointments };
  }

  assertAuthorized(actor, "appointment:read");

  const appointments = await db.appointment.findMany({
    where: {
      ...(query.patientId ? { patientId: query.patientId } : {}),
      ...(query.status ? { status: query.status } : {}),
    },
    orderBy: { scheduledAt: "asc" },
    take: 100,
    select: APPOINTMENT_SELECT,
  });

  return { appointments };
}

export async function requestAppointment(
  actor: ActorContext,
  input: CreateAppointmentInput
) {
  assertAuthorized(actor, "appointment:request");

  let targetPatientId = input.patientId;
  if (actor.role === "CITIZEN") {
    const ownProfile = await db.patientProfile.findUnique({
      where: { userId: actor.userId },
      select: { id: true },
    });

    if (!ownProfile) {
      throw new ValidationError(
        "Link or claim a patient profile before requesting an appointment"
      );
    }
    if (input.patientId && input.patientId !== ownProfile.id) {
      throw new ForbiddenError("Citizens can only request appointments for themselves");
    }
    targetPatientId = ownProfile.id;
  } else if (!targetPatientId) {
    throw new ValidationError("patientId is required when booking on behalf of a patient");
  }

  try {
    const appointment = await db.$transaction(async (tx) => {
      const patient = await tx.patientProfile.findUnique({
        where: { id: targetPatientId },
        select: { id: true },
      });
      if (!patient) {
        throw new NotFoundError("Patient profile not found");
      }

      let professionalId = input.professionalId;
      let scheduledAt = input.scheduledAt;

      if (input.slotId) {
        const reserved = await tx.availabilitySlot.updateMany({
          where: { id: input.slotId, isBooked: false },
          data: { isBooked: true },
        });
        if (reserved.count !== 1) {
          const exists = await tx.availabilitySlot.findUnique({
            where: { id: input.slotId },
            select: { id: true },
          });
          if (!exists) {
            throw new NotFoundError("Availability slot not found");
          }
          throw new ConflictError("Availability slot is already booked");
        }

        const slot = await tx.availabilitySlot.findUniqueOrThrow({
          where: { id: input.slotId },
          select: { professionalId: true, startTime: true },
        });

        professionalId = slot.professionalId;
        scheduledAt = slot.startTime;
      }

      if (!professionalId || !scheduledAt) {
        throw new ValidationError("professionalId and scheduledAt are required");
      }

      const professional = await tx.user.findUnique({
        where: { id: professionalId },
        select: { id: true, role: true, status: true },
      });
      if (
        !professional ||
        professional.role !== "PROFESSIONAL" ||
        professional.status !== "ACTIVE"
      ) {
        throw new NotFoundError("Healthcare professional not found");
      }

      return tx.appointment.create({
        data: {
          patientId: patient.id,
          professionalId,
          slotId: input.slotId ?? null,
          status: "REQUESTED",
          reason: input.reason,
          notes: input.notes ?? null,
          scheduledAt,
          createdById: actor.userId,
        },
        select: APPOINTMENT_SELECT,
      });
    });

    return { appointment };
  } catch (error) {
    if (isUniqueConstraintError(error, "slotId")) {
      throw new ConflictError("Availability slot is already booked");
    }
    throw error;
  }
}

export async function transitionAppointment(
  actor: ActorContext,
  appointmentId: string,
  input: TransitionAppointmentInput
) {
  const existing = await db.appointment.findUnique({
    where: { id: appointmentId },
    select: {
      id: true,
      status: true,
      slotId: true,
      scheduledAt: true,
      reason: true,
      patient: {
        select: {
          userId: true,
        },
      },
      consultation: {
        select: {
          id: true,
        },
      },
    },
  });

  if (!existing) {
    throw new NotFoundError("Appointment not found");
  }

  if (actor.role === "CITIZEN") {
    if (existing.patient.userId !== actor.userId) {
      throw new ForbiddenError("You can only modify your own appointments");
    }
    if (!CITIZEN_TRANSITIONS.has(input.status)) {
      throw new ForbiddenError(
        `Citizens cannot transition appointments to ${input.status}`
      );
    }
  } else if (actor.role === "BHW") {
    assertAuthorized(actor, "appointment:manage");
    if (!BHW_TRANSITIONS.has(input.status)) {
      throw new ForbiddenError(
        `BHWs cannot transition appointments to ${input.status}`
      );
    }
  } else if (actor.role === "PROFESSIONAL") {
    assertAuthorized(actor, "appointment:manage");
  } else {
    assertAuthorized(actor, "appointment:manage");
  }

  const nextStatus = transitionAppointmentStatus(existing.status, input.status, {
    hasConsultation: Boolean(existing.consultation),
  });

  if (
    nextStatus === "RESCHEDULED" &&
    !input.newSlotId &&
    !input.scheduledAt
  ) {
    throw new ValidationError(
      "Rescheduling requires newSlotId or scheduledAt"
    );
  }

  try {
    const appointment = await db.$transaction(async (tx) => {
      let nextSlotId: string | null | undefined = undefined;
      let nextScheduledAt = existing.scheduledAt;

      if (
        (nextStatus === "CANCELLED" || nextStatus === "NO_SHOW") &&
        existing.slotId
      ) {
        await tx.availabilitySlot.update({
          where: { id: existing.slotId },
          data: { isBooked: false },
        });
        nextSlotId = null;
      }

      if (nextStatus === "RESCHEDULED") {
        if (existing.slotId) {
          await tx.availabilitySlot.update({
            where: { id: existing.slotId },
            data: { isBooked: false },
          });
          nextSlotId = null;
        }

        if (input.newSlotId) {
          const reserved = await tx.availabilitySlot.updateMany({
            where: { id: input.newSlotId, isBooked: false },
            data: { isBooked: true },
          });
          if (reserved.count !== 1) {
            throw new ConflictError("Target availability slot is already booked");
          }
          const slot = await tx.availabilitySlot.findUniqueOrThrow({
            where: { id: input.newSlotId },
            select: { startTime: true },
          });
          nextSlotId = input.newSlotId;
          nextScheduledAt = slot.startTime;
        } else if (input.scheduledAt) {
          nextScheduledAt = input.scheduledAt;
        }
      }

      const updated = await tx.appointment.update({
        where: { id: existing.id },
        data: {
          status: nextStatus,
          ...(nextSlotId !== undefined ? { slotId: nextSlotId } : {}),
          scheduledAt: nextScheduledAt,
          ...(input.notes !== undefined ? { notes: input.notes } : {}),
        },
        select: APPOINTMENT_SELECT,
      });

      if (
        existing.patient.userId &&
        (nextStatus === "CONFIRMED" ||
          nextStatus === "RESCHEDULED" ||
          nextStatus === "CANCELLED")
      ) {
        await createAppointmentNotification(tx, {
          userId: existing.patient.userId,
          appointmentId: updated.id,
          status: nextStatus,
          scheduledAt: updated.scheduledAt,
          reason: updated.reason,
        });
      }

      return updated;
    });

    return { appointment };
  } catch (error) {
    if (isUniqueConstraintError(error, "slotId")) {
      throw new ConflictError("Target availability slot is already booked");
    }
    throw error;
  }
}
