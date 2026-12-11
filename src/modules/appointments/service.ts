import type { Prisma } from "@prisma/client";
import {
  ACTIVE_QUEUE_STATUSES,
  generateSessionWindows,
  sortClinicQueue,
} from "@/core/appointments/queue";
import {
  planAppointmentTransition,
  transitionAppointmentStatus,
} from "@/core/appointments/state-machine";
import {
  assertAuthorized,
  assertRoleAuthorized,
  type ActorContext,
} from "@/core/auth/rbac";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from "@/core/errors";
import { getClinicDayBoundsUtc } from "@/core/time/clinic-clock";
import { db } from "@/lib/db";
import { createAppointmentNotification } from "@/modules/notifications/service";
import {
  resolvePatientReadScope,
  resolveRequiredPatientTarget,
} from "@/modules/patients/scope";
import type {
  CreateAppointmentInput,
  CreateSlotInput,
  ListAppointmentsQuery,
  ListSlotsQuery,
  TransitionAppointmentInput,
  UpdateSlotInput,
} from "@/modules/appointments/schemas";

const SLOT_SELECT = {
  id: true,
  professionalId: true,
  startTime: true,
  endTime: true,
  capacity: true,
  bookedCount: true,
  allowWalkIns: true,
  label: true,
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
  priority: true,
  queueNumber: true,
  arrivedAt: true,
  isWalkIn: true,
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
      capacity: true,
      bookedCount: true,
      label: true,
    },
  },
  consultation: {
    select: {
      id: true,
    },
  },
} as const;

function withRemainingCapacity<
  T extends { capacity: number; bookedCount: number }
>(slot: T) {
  return {
    ...slot,
    remainingCapacity: Math.max(0, slot.capacity - slot.bookedCount),
  };
}

async function reserveSlotCapacity(
  tx: Prisma.TransactionClient,
  slotId: string
): Promise<{ professionalId: string; startTime: Date }> {
  const updatedRows = await tx.$executeRaw`
    UPDATE "AvailabilitySlot"
    SET "bookedCount" = "bookedCount" + 1,
        "isBooked" = ("bookedCount" + 1 >= "capacity")
    WHERE "id" = ${slotId}
      AND "bookedCount" < "capacity"
  `;

  if (updatedRows !== 1) {
    const exists = await tx.availabilitySlot.findUnique({
      where: { id: slotId },
      select: { id: true },
    });
    if (!exists) {
      throw new NotFoundError("Availability slot not found");
    }
    throw new ConflictError("Availability slot is already at full capacity");
  }

  return tx.availabilitySlot.findUniqueOrThrow({
    where: { id: slotId },
    select: { professionalId: true, startTime: true },
  });
}

async function releaseSlotCapacity(
  tx: Prisma.TransactionClient,
  slotId: string
): Promise<void> {
  await tx.$executeRaw`
    UPDATE "AvailabilitySlot"
    SET "bookedCount" = GREATEST(0, "bookedCount" - 1),
        "isBooked" = (GREATEST(0, "bookedCount" - 1) >= "capacity")
    WHERE "id" = ${slotId}
  `;
}

async function assignNextQueueNumber(
  tx: Prisma.TransactionClient,
  scheduledAt: Date
): Promise<number> {
  const { start: dayStart, end: dayEnd } = getClinicDayBoundsUtc(scheduledAt);

  const agg = await tx.appointment.aggregate({
    where: {
      scheduledAt: {
        gte: dayStart,
        lt: dayEnd,
      },
    },
    _max: {
      queueNumber: true,
    },
  });

  return (agg._max.queueNumber ?? 0) + 1;
}

export async function listSlots(actor: ActorContext, query: ListSlotsQuery) {
  assertAuthorized(actor, "slot:read");

  const includeBooked =
    query.includeBooked && actor.role === "PROFESSIONAL";

  const now = new Date();
  const applyDefaultFutureFilter = !query.includePast && !query.from;

  const slots = await db.availabilitySlot.findMany({
    where: {
      ...(includeBooked ? { professionalId: actor.userId } : { isBooked: false }),
      ...(query.professionalId && !includeBooked
        ? { professionalId: query.professionalId }
        : {}),
      ...(applyDefaultFutureFilter ? { endTime: { gte: now } } : {}),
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

  return { slots: slots.map(withRemainingCapacity) };
}

export async function createAvailabilitySlot(
  actor: ActorContext,
  input: CreateSlotInput
) {
  assertAuthorized(actor, "slot:manage_own");

  const windows = generateSessionWindows({
    startTime: input.startTime,
    endTime: input.endTime,
    blockMinutes: input.blockMinutes,
    repeatDays: input.repeatDays,
  });

  const createdSlots = await db.$transaction(async (tx) => {
    for (const window of windows) {
      const overlapping = await tx.availabilitySlot.findFirst({
        where: {
          professionalId: actor.userId,
          startTime: { lt: window.endTime },
          endTime: { gt: window.startTime },
        },
        select: { id: true },
      });

      if (overlapping) {
        throw new ConflictError("Availability slot overlaps an existing window");
      }
    }

    const created = [];
    for (const window of windows) {
      const slot = await tx.availabilitySlot.create({
        data: {
          professionalId: actor.userId,
          startTime: window.startTime,
          endTime: window.endTime,
          capacity: input.capacity,
          bookedCount: 0,
          allowWalkIns: input.allowWalkIns,
          label: input.label || null,
          isBooked: false,
        },
        select: SLOT_SELECT,
      });
      created.push(withRemainingCapacity(slot));
    }

    return created;
  });

  return {
    slot: createdSlots[0],
    slots: createdSlots,
  };
}

export async function updateAvailabilitySlot(
  actor: ActorContext,
  slotId: string,
  input: UpdateSlotInput
) {
  assertAuthorized(actor, "slot:manage_own");

  const updated = await db.$transaction(async (tx) => {
    await tx.$executeRaw`
      SELECT "id" FROM "AvailabilitySlot" WHERE "id" = ${slotId} FOR UPDATE
    `;

    const existing = await tx.availabilitySlot.findUnique({
      where: { id: slotId },
      select: {
        id: true,
        professionalId: true,
        startTime: true,
        endTime: true,
        capacity: true,
        bookedCount: true,
      },
    });

    if (!existing) {
      throw new NotFoundError("Availability slot not found");
    }

    if (existing.professionalId !== actor.userId) {
      throw new ForbiddenError("You can only update your own availability slots");
    }

    const timeChanged =
      input.startTime !== undefined || input.endTime !== undefined;
    if (timeChanged && existing.bookedCount > 0) {
      throw new ConflictError(
        "Cannot change the time window of a session with active bookings"
      );
    }

    const nextStart = input.startTime ?? existing.startTime;
    const nextEnd = input.endTime ?? existing.endTime;
    if (nextEnd.getTime() <= nextStart.getTime()) {
      throw new ValidationError("endTime must be after startTime");
    }

    if (timeChanged) {
      const overlapping = await tx.availabilitySlot.findFirst({
        where: {
          professionalId: actor.userId,
          id: { not: existing.id },
          startTime: { lt: nextEnd },
          endTime: { gt: nextStart },
        },
        select: { id: true },
      });
      if (overlapping) {
        throw new ConflictError("Availability slot overlaps an existing window");
      }
    }

    const nextCapacity = input.capacity ?? existing.capacity;
    if (nextCapacity < existing.bookedCount) {
      throw new ConflictError(
        `Capacity cannot be lower than current booked count (${existing.bookedCount})`
      );
    }

    return tx.availabilitySlot.update({
      where: { id: existing.id },
      data: {
        ...(input.startTime !== undefined ? { startTime: input.startTime } : {}),
        ...(input.endTime !== undefined ? { endTime: input.endTime } : {}),
        ...(input.capacity !== undefined ? { capacity: input.capacity } : {}),
        ...(input.allowWalkIns !== undefined
          ? { allowWalkIns: input.allowWalkIns }
          : {}),
        ...(input.label !== undefined ? { label: input.label } : {}),
        isBooked: existing.bookedCount >= nextCapacity,
      },
      select: SLOT_SELECT,
    });
  });

  return { slot: withRemainingCapacity(updated) };
}

export async function deleteAvailabilitySlot(
  actor: ActorContext,
  slotId: string
) {
  assertAuthorized(actor, "slot:manage_own");

  const deletedId = await db.$transaction(async (tx) => {
    await tx.$executeRaw`
      SELECT "id" FROM "AvailabilitySlot" WHERE "id" = ${slotId} FOR UPDATE
    `;

    const existing = await tx.availabilitySlot.findUnique({
      where: { id: slotId },
      select: { id: true, professionalId: true, bookedCount: true },
    });

    if (!existing) {
      throw new NotFoundError("Availability slot not found");
    }

    if (existing.professionalId !== actor.userId) {
      throw new ForbiddenError("You can only delete your own availability slots");
    }

    if (existing.bookedCount > 0) {
      throw new ConflictError("Cannot delete a session slot with active bookings");
    }

    await tx.availabilitySlot.delete({
      where: { id: existing.id },
    });

    return existing.id;
  });

  return { deleted: true, id: deletedId };
}

export async function listAppointments(
  actor: ActorContext,
  query: ListAppointmentsQuery
) {
  const scope = await resolvePatientReadScope(
    actor,
    "appointment:read",
    query.patientId
  );
  if (scope.kind === "unlinked-citizen") {
    return { appointments: [] };
  }
  if (scope.kind === "citizen") {
    const appointments = await db.appointment.findMany({
      where: {
        patientId: scope.patientId,
        ...(query.status ? { status: query.status } : {}),
      },
      orderBy: { scheduledAt: "desc" },
      take: 50,
      select: APPOINTMENT_SELECT,
    });

    return { appointments };
  }

  const effectiveProfessionalId =
    query.mine && actor.role === "PROFESSIONAL"
      ? actor.userId
      : query.professionalId;

  const isQueueScope = query.scope === "queue";
  const isTodayScope = query.scope === "today";

  const todayBounds = (() => {
    if (!isTodayScope) {
      return undefined;
    }
    const { start, end } = getClinicDayBoundsUtc(new Date());
    return { gte: start, lt: end };
  })();

  const appointments = await db.appointment.findMany({
    where: {
      ...(query.patientId ? { patientId: query.patientId } : {}),
      ...(effectiveProfessionalId
        ? { professionalId: effectiveProfessionalId }
        : {}),
      ...(query.status
        ? { status: query.status }
        : isQueueScope
          ? { status: { in: [...ACTIVE_QUEUE_STATUSES] } }
          : {}),
      ...(todayBounds ? { scheduledAt: todayBounds } : {}),
    },
    orderBy: { scheduledAt: "asc" },
    take: isQueueScope || isTodayScope ? 200 : 100,
    select: APPOINTMENT_SELECT,
  });

  if (isQueueScope || isTodayScope) {
    return { appointments: sortClinicQueue(appointments) };
  }

  return { appointments };
}

export async function requestAppointment(
  actor: ActorContext,
  input: CreateAppointmentInput
) {
  assertRoleAuthorized(actor, "appointment:request");

  const effectivePriority = actor.role === "CITIZEN" ? "NORMAL" : input.priority;
  const effectiveWalkIn =
    actor.role === "CITIZEN" ? false : input.isWalkIn || !input.slotId;
  const arrivedAt =
    actor.role === "CITIZEN"
      ? null
      : input.checkInNow || effectiveWalkIn
        ? new Date()
        : null;

  const appointment = await db.$transaction(async (tx) => {
    const { patientId: targetPatientId } = await resolveRequiredPatientTarget(
      actor,
      "appointment:request",
      input.patientId,
      {
        client: tx,
        missingStaffPatientIdMessage:
          "patientId is required when booking on behalf of a patient",
        unlinkedCitizenMessage:
          "Link or claim a patient profile before requesting an appointment",
        foreignCitizenMessage:
          "Citizens can only request appointments for themselves",
      }
    );

    let professionalId = input.professionalId;
    let scheduledAt = input.scheduledAt;

    if (input.slotId) {
      const slot = await reserveSlotCapacity(tx, input.slotId);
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

    const queueNumber = await assignNextQueueNumber(tx, scheduledAt);

    return tx.appointment.create({
      data: {
        patientId: targetPatientId,
        professionalId,
        slotId: input.slotId ?? null,
        status: "REQUESTED",
        priority: effectivePriority,
        queueNumber,
        arrivedAt,
        isWalkIn: effectiveWalkIn,
        reason: input.reason,
        notes: input.notes ?? null,
        scheduledAt,
        createdById: actor.userId,
      },
      select: APPOINTMENT_SELECT,
    });
  });

  return { appointment };
}

export async function transitionAppointment(
  actor: ActorContext,
  appointmentId: string,
  input: TransitionAppointmentInput
) {
  const appointment = await db.$transaction(async (tx) => {
    await tx.$executeRaw`
      SELECT "id" FROM "Appointment" WHERE "id" = ${appointmentId} FOR UPDATE
    `;

    const existing = await tx.appointment.findUnique({
      where: { id: appointmentId },
      select: {
        id: true,
        status: true,
        slotId: true,
        professionalId: true,
        scheduledAt: true,
        arrivedAt: true,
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

    const plan = planAppointmentTransition({
      actor,
      target: {
        status: existing.status,
        patientUserId: existing.patient.userId,
        slotId: existing.slotId,
        hasConsultation: Boolean(existing.consultation),
      },
      request: input,
    });

    let nextSlotId: string | null | undefined = undefined;
    let nextScheduledAt = existing.scheduledAt;
    let nextProfessionalId = existing.professionalId;

    if (plan.shouldReleaseCurrentSlot && existing.slotId) {
      await releaseSlotCapacity(tx, existing.slotId);
      nextSlotId = null;
    }

    if (plan.shouldReserveNewSlot && input.newSlotId) {
      const slot = await reserveSlotCapacity(tx, input.newSlotId);
      nextSlotId = input.newSlotId;
      nextScheduledAt = slot.startTime;
      nextProfessionalId = slot.professionalId;
    } else if (input.status === "RESCHEDULED" && input.scheduledAt) {
      nextScheduledAt = input.scheduledAt;
    }

    const nextArrivedAt =
      input.checkIn === true
        ? (existing.arrivedAt ?? new Date())
        : input.checkIn === false
          ? null
          : undefined;

    const updated = await tx.appointment.update({
      where: { id: existing.id },
      data: {
        status: plan.nextStatus,
        professionalId: nextProfessionalId,
        ...(nextSlotId !== undefined ? { slotId: nextSlotId } : {}),
        scheduledAt: nextScheduledAt,
        ...(input.priority !== undefined ? { priority: input.priority } : {}),
        ...(nextArrivedAt !== undefined ? { arrivedAt: nextArrivedAt } : {}),
        ...(input.notes !== undefined ? { notes: input.notes } : {}),
      },
      select: APPOINTMENT_SELECT,
    });

    if (plan.shouldNotifyPatient && existing.patient.userId) {
      await createAppointmentNotification(tx, {
        userId: existing.patient.userId,
        appointmentId: updated.id,
        status: plan.nextStatus,
        scheduledAt: updated.scheduledAt,
        reason: updated.reason,
      });
    }

    return updated;
  });

  return { appointment };
}

export async function attachConsultationToAppointmentInTx(
  tx: Prisma.TransactionClient,
  params: {
    appointmentId: string;
    patientId: string;
    completeAppointment: boolean;
  }
): Promise<string> {
  await tx.$executeRaw`
    SELECT "id" FROM "Appointment" WHERE "id" = ${params.appointmentId} FOR UPDATE
  `;

  const appointment = await tx.appointment.findUnique({
    where: { id: params.appointmentId },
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
  if (appointment.patientId !== params.patientId) {
    throw new ValidationError("Appointment does not belong to this patient");
  }
  if (appointment.consultation) {
    throw new ConflictError("Appointment already has a consultation record");
  }

  if (params.completeAppointment) {
    const nextStatus = transitionAppointmentStatus(
      appointment.status,
      "COMPLETED",
      { hasConsultation: true }
    );
    await tx.appointment.update({
      where: { id: appointment.id },
      data: { status: nextStatus },
    });
  }

  return appointment.id;
}

export async function getProfessionalDashboardMetrics(actor: ActorContext) {
  assertAuthorized(actor, "appointment:manage");

  const [openSlots, activePrescriptions, activeQueueCount] = await Promise.all([
    db.availabilitySlot.count({
      where: { professionalId: actor.userId, isBooked: false },
    }),
    db.prescription.count({
      where: { professionalId: actor.userId, status: "ACTIVE" },
    }),
    db.appointment.count({
      where: {
        professionalId: actor.userId,
        status: { in: ["REQUESTED", "CONFIRMED", "IN_PROGRESS"] },
      },
    }),
  ]);

  return { openSlots, activePrescriptions, activeQueueCount };
}
