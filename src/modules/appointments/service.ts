import type { AppointmentStatus, Prisma } from "@prisma/client";
import {
  ACTIVE_QUEUE_STATUSES,
  generateSessionWindows,
  sortClinicQueue,
} from "@/core/appointments/queue";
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
import {
  resolvePatientReadScope,
  resolveRequiredCitizenPatientId,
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

const CITIZEN_TRANSITIONS = new Set<AppointmentStatus>(["CANCELLED", "RESCHEDULED"]);
const BHW_TRANSITIONS = new Set<AppointmentStatus>([
  "CONFIRMED",
  "RESCHEDULED",
  "CANCELLED",
  "NO_SHOW",
]);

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
  const dayStart = new Date(scheduledAt);
  dayStart.setUTCHours(0, 0, 0, 0);
  const dayEnd = new Date(dayStart.getTime() + 24 * 60 * 60 * 1000);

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

  const existing = await db.availabilitySlot.findUnique({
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
    const overlapping = await db.availabilitySlot.findFirst({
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

  const updated = await db.availabilitySlot.update({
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

  return { slot: withRemainingCapacity(updated) };
}

export async function deleteAvailabilitySlot(
  actor: ActorContext,
  slotId: string
) {
  assertAuthorized(actor, "slot:manage_own");

  const existing = await db.availabilitySlot.findUnique({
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

  await db.availabilitySlot.delete({
    where: { id: existing.id },
  });

  return { deleted: true, id: existing.id };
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
    const start = new Date();
    start.setUTCHours(0, 0, 0, 0);
    const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);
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
  assertAuthorized(actor, "appointment:request");

  let targetPatientId = input.patientId;
  if (actor.role === "CITIZEN") {
    targetPatientId = await resolveRequiredCitizenPatientId(actor, input.patientId, {
      unlinked: "Link or claim a patient profile before requesting an appointment",
      foreign: "Citizens can only request appointments for themselves",
    });
  } else if (!targetPatientId) {
    throw new ValidationError("patientId is required when booking on behalf of a patient");
  }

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
        patientId: patient.id,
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
  const existing = await db.appointment.findUnique({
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

  if (actor.role === "CITIZEN") {
    if (existing.patient.userId !== actor.userId) {
      throw new ForbiddenError("You can only modify your own appointments");
    }
    if (input.priority !== undefined || input.checkIn !== undefined) {
      throw new ForbiddenError("Citizens cannot update queue priority or check-in");
    }
    if (!input.status || !CITIZEN_TRANSITIONS.has(input.status)) {
      throw new ForbiddenError(
        `Citizens cannot transition appointments to ${input.status ?? "unknown"}`
      );
    }
  } else if (actor.role === "BHW") {
    assertAuthorized(actor, "appointment:manage");
    if (input.status && !BHW_TRANSITIONS.has(input.status)) {
      throw new ForbiddenError(
        `BHWs cannot transition appointments to ${input.status}`
      );
    }
  } else {
    assertAuthorized(actor, "appointment:manage");
  }

  const nextStatus = input.status
    ? transitionAppointmentStatus(existing.status, input.status, {
        hasConsultation: Boolean(existing.consultation),
      })
    : existing.status;

  if (
    input.status === "RESCHEDULED" &&
    !input.newSlotId &&
    !input.scheduledAt
  ) {
    throw new ValidationError(
      "Rescheduling requires newSlotId or scheduledAt"
    );
  }

  const appointment = await db.$transaction(async (tx) => {
    let nextSlotId: string | null | undefined = undefined;
    let nextScheduledAt = existing.scheduledAt;
    let nextProfessionalId = existing.professionalId;

    if (
      (input.status === "CANCELLED" || input.status === "NO_SHOW") &&
      existing.slotId
    ) {
      await releaseSlotCapacity(tx, existing.slotId);
      nextSlotId = null;
    }

    if (input.status === "RESCHEDULED") {
      if (existing.slotId) {
        await releaseSlotCapacity(tx, existing.slotId);
        nextSlotId = null;
      }

      if (input.newSlotId) {
        const slot = await reserveSlotCapacity(tx, input.newSlotId);
        nextSlotId = input.newSlotId;
        nextScheduledAt = slot.startTime;
        nextProfessionalId = slot.professionalId;
      } else if (input.scheduledAt) {
        nextScheduledAt = input.scheduledAt;
      }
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
        status: nextStatus,
        professionalId: nextProfessionalId,
        ...(nextSlotId !== undefined ? { slotId: nextSlotId } : {}),
        scheduledAt: nextScheduledAt,
        ...(input.priority !== undefined ? { priority: input.priority } : {}),
        ...(nextArrivedAt !== undefined ? { arrivedAt: nextArrivedAt } : {}),
        ...(input.notes !== undefined ? { notes: input.notes } : {}),
      },
      select: APPOINTMENT_SELECT,
    });

    if (
      existing.patient.userId &&
      input.status &&
      (input.status === "CONFIRMED" ||
        input.status === "RESCHEDULED" ||
        input.status === "CANCELLED")
    ) {
      await createAppointmentNotification(tx, {
        userId: existing.patient.userId,
        appointmentId: updated.id,
        status: input.status,
        scheduledAt: updated.scheduledAt,
        reason: updated.reason,
      });
    }

    return updated;
  });

  return { appointment };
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
