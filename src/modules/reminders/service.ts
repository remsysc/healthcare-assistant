import type { ActorContext } from "@/core/auth/rbac";
import { transitionDoseStatus } from "@/core/medications/dose-machine";
import type { ReminderChannel } from "@/core/medications/idempotency";
import {
  computeAdherenceSummary,
  computeDailyScheduleSlots,
  computeDueScheduleTimes,
} from "@/core/medications/schedule-calc";
import {
  clinicDateTimeToUtc,
  formatClinicDate,
} from "@/core/time/clinic-clock";
import { db } from "@/lib/db";
import { isUniqueConstraintError } from "@/lib/db-errors";
import { recordAuditEvent } from "@/modules/audit/service";
import { deliverReminderIntent } from "@/modules/notifications/service";
import type { NotificationTransport } from "@/modules/notifications/transport";
import {
  loadAuthorizedPatientRecord,
  resolvePatientReadScope,
  resolveStaffPatientTarget,
} from "@/modules/patients/scope";
import { listPushSubscriptionsByUserIds } from "@/modules/push/service";
import type { LogDoseInput, ScheduleQuery } from "@/modules/reminders/schemas";

export async function getPatientAdherenceMetrics(
  patientId: string,
  now = new Date()
) {
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  const logs = await db.medicationDoseLog.findMany({
    where: {
      patientId,
      scheduledFor: { gte: thirtyDaysAgo, lte: now },
    },
    select: {
      status: true,
      scheduledFor: true,
    },
  });

  return {
    adherence7d: computeAdherenceSummary(logs, now, 7),
    adherence30d: computeAdherenceSummary(logs, now, 30),
  };
}

export async function getMedicationSchedule(
  actor: ActorContext,
  query: ScheduleQuery,
  meta: { ipAddress: string | null }
) {
  const now = new Date();
  const clinicDate = query.date ?? formatClinicDate(now);
  const scope = await resolvePatientReadScope(
    actor,
    "medication:read_schedule",
    query.patientId
  );
  if (scope.kind === "unlinked-citizen") {
    return {
      date: clinicDate,
      patientId: null,
      activeItems: [],
      dailyDoses: [],
      adherence7d: computeAdherenceSummary([], now, 7),
      adherence30d: computeAdherenceSummary([], now, 30),
    };
  }

  let targetPatientId: string;
  if (scope.kind === "citizen") {
    targetPatientId = scope.patientId;
  } else {
    targetPatientId = await resolveStaffPatientTarget(scope.patientId, {
      missingMessage: "patientId query parameter is required for staff",
    });

    await recordAuditEvent(db, {
      actorId: actor.userId,
      actorRole: actor.role,
      action: "ADHERENCE_SUMMARY_VIEWED",
      resourceType: "PatientProfile",
      resourceId: targetPatientId,
      metadata: { date: clinicDate },
      ipAddress: meta.ipAddress,
    });
  }

  const dayStartUtc = clinicDateTimeToUtc(clinicDate, "00:00");
  const dayEndUtc = new Date(dayStartUtc.getTime() + 24 * 60 * 60 * 1000);

  const [activeItems, dayLogs, metrics] = await Promise.all([
    db.prescriptionItem.findMany({
      where: {
        prescription: {
          patientId: targetPatientId,
          status: "ACTIVE",
        },
      },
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
    }),
    db.medicationDoseLog.findMany({
      where: {
        patientId: targetPatientId,
        scheduledFor: {
          gte: dayStartUtc,
          lt: dayEndUtc,
        },
      },
      select: {
        id: true,
        prescriptionItemId: true,
        scheduledFor: true,
        status: true,
        actedAt: true,
        snoozeUntil: true,
      },
    }),
    getPatientAdherenceMetrics(targetPatientId, now),
  ]);

  const logByKey = new Map<string, (typeof dayLogs)[number]>();
  for (const log of dayLogs) {
    logByKey.set(`${log.prescriptionItemId}:${log.scheduledFor.toISOString()}`, log);
  }

  const slots = computeDailyScheduleSlots(activeItems, clinicDate);
  const dailyDoses = slots.map((slot) => {
    const existingLog = logByKey.get(
      `${slot.prescriptionItemId}:${slot.scheduledFor.toISOString()}`
    );
    return {
      doseLogId: existingLog?.id ?? null,
      prescriptionItemId: slot.prescriptionItemId,
      medicationName: slot.medicationName,
      dosage: slot.dosage,
      frequency: slot.frequency,
      instructions: slot.instructions,
      hhmm: slot.hhmm,
      scheduledFor: slot.scheduledFor,
      status: existingLog?.status ?? "SCHEDULED",
      actedAt: existingLog?.actedAt ?? null,
      snoozeUntil: existingLog?.snoozeUntil ?? null,
    };
  });

  return {
    date: clinicDate,
    patientId: targetPatientId,
    activeItems,
    dailyDoses,
    adherence7d: metrics.adherence7d,
    adherence30d: metrics.adherence30d,
  };
}

export async function logMedicationDose(
  actor: ActorContext,
  doseId: string,
  input: LogDoseInput
) {
  const existing = await loadAuthorizedPatientRecord({
    actor,
    action: "dose:log_own",
    notFoundMessage: "Medication dose log not found",
    getOwnerUserId: (item) => item.patient.userId,
    load: () =>
      db.medicationDoseLog.findUnique({
        where: { id: doseId },
        select: {
          id: true,
          patientId: true,
          status: true,
          patient: {
            select: {
              userId: true,
            },
          },
        },
      }),
  });

  const now = new Date();
  const snoozeUntil =
    input.action === "SNOOZED" && input.snoozeMinutes
      ? new Date(now.getTime() + input.snoozeMinutes * 60 * 1000)
      : undefined;

  const next = transitionDoseStatus(existing.status, input.action, now, snoozeUntil);

  const dose = await db.medicationDoseLog.update({
    where: { id: existing.id },
    data: {
      status: next.status,
      actedAt: next.actedAt,
      snoozeUntil: next.snoozeUntil,
    },
    select: {
      id: true,
      prescriptionItemId: true,
      patientId: true,
      scheduledFor: true,
      status: true,
      actedAt: true,
      snoozeUntil: true,
    },
  });

  const metrics = await getPatientAdherenceMetrics(existing.patientId, now);

  return {
    dose,
    adherence7d: metrics.adherence7d,
    adherence30d: metrics.adherence30d,
  };
}

export async function dispatchDueReminders(options?: {
  now?: Date;
  channels?: ReminderChannel[];
  transport?: NotificationTransport;
}) {
  const now = options?.now ?? new Date();
  const channels: ReminderChannel[] = options?.channels ?? [
    "IN_APP",
    "EMAIL",
    "WEB_PUSH",
  ];
  const windowStart = new Date(now.getTime() - 5 * 60 * 1000);

  const items = await db.prescriptionItem.findMany({
    where: {
      reminderEnabled: true,
      prescription: {
        status: "ACTIVE",
      },
    },
    select: {
      id: true,
      medicationName: true,
      dosage: true,
      scheduleTimes: true,
      startDate: true,
      endDate: true,
      prescription: {
        select: {
          patientId: true,
          patient: {
            select: {
              userId: true,
            },
          },
        },
      },
    },
  });

  let createdDoseLogs = 0;

  for (const item of items) {
    const dueTimestamps = computeDueScheduleTimes(item, now, 5);
    for (const scheduledFor of dueTimestamps) {
      try {
        const existing = await db.medicationDoseLog.findUnique({
          where: {
            prescriptionItemId_scheduledFor: {
              prescriptionItemId: item.id,
              scheduledFor,
            },
          },
          select: { id: true },
        });
        if (!existing) {
          await db.medicationDoseLog.create({
            data: {
              prescriptionItemId: item.id,
              patientId: item.prescription.patientId,
              scheduledFor,
              status: "PENDING",
            },
          });
          createdDoseLogs += 1;
        }
      } catch (error) {
        if (!isUniqueConstraintError(error, "prescriptionItemId")) {
          throw error;
        }
      }
    }
  }

  const dueLogs = await db.medicationDoseLog.findMany({
    where: {
      OR: [
        {
          status: "PENDING",
          scheduledFor: { gte: windowStart, lte: now },
        },
        {
          status: "SNOOZED",
          snoozeUntil: { lte: now },
        },
      ],
    },
    select: {
      id: true,
      status: true,
      scheduledFor: true,
      snoozeUntil: true,
      prescriptionItem: {
        select: {
          medicationName: true,
          dosage: true,
        },
      },
      patient: {
        select: {
          userId: true,
          fullName: true,
          user: {
            select: {
              email: true,
            },
          },
        },
      },
    },
  });

  const userIds = Array.from(
    new Set(
      dueLogs
        .map((dose) => dose.patient.userId)
        .filter((userId): userId is string => Boolean(userId))
    )
  );
  const subscriptionsByUser = channels.includes("WEB_PUSH")
    ? await listPushSubscriptionsByUserIds(userIds)
    : new Map();

  let sentNotifications = 0;
  let failedNotifications = 0;
  let skippedDuplicates = 0;

  for (const dose of dueLogs) {
    const userId = dose.patient.userId;
    if (!userId) {
      continue;
    }

    const snoozeUntilIso =
      dose.status === "SNOOZED" && dose.snoozeUntil
        ? dose.snoozeUntil.toISOString()
        : undefined;

    const counts = await deliverReminderIntent(
      {
        doseLogId: dose.id,
        userId,
        recipientEmail: dose.patient.user?.email ?? null,
        patientName: dose.patient.fullName,
        medicationName: dose.prescriptionItem.medicationName,
        dosage: dose.prescriptionItem.dosage,
        scheduledFor: dose.scheduledFor,
        snoozeUntilIso,
        title: `Medication reminder: ${dose.prescriptionItem.medicationName}`,
        body: `Take ${dose.prescriptionItem.medicationName} (${dose.prescriptionItem.dosage}).`,
        payloadJson: {
          doseLogId: dose.id,
          scheduledFor: dose.scheduledFor.toISOString(),
        },
        pushSubscriptions: subscriptionsByUser.get(userId) ?? [],
      },
      channels,
      now,
      options?.transport
    );

    sentNotifications += counts.sentNotifications;
    failedNotifications += counts.failedNotifications;
    skippedDuplicates += counts.skippedDuplicates;
  }

  await recordAuditEvent(db, {
    actorId: null,
    actorRole: null,
    action: "REMINDER_DISPATCH_RAN",
    resourceType: "ReminderDispatcher",
    resourceId: "tick",
    metadata: {
      createdDoseLogs,
      dueDoseCount: dueLogs.length,
      sentNotifications,
      failedNotifications,
      skippedDuplicates,
    },
    ipAddress: null,
  });

  return {
    dispatchedAt: now.toISOString(),
    createdDoseLogs,
    dueDoseCount: dueLogs.length,
    sentNotifications,
    failedNotifications,
    skippedDuplicates,
  };
}
