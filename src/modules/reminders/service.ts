import { assertAuthorized, type ActorContext } from "@/core/auth/rbac";
import { ForbiddenError, NotFoundError, ValidationError } from "@/core/errors";
import { transitionDoseStatus } from "@/core/medications/dose-machine";
import {
  buildDoseNotificationIdempotencyKey,
  type ReminderChannel,
} from "@/core/medications/idempotency";
import {
  clinicDateTimeToUtc,
  computeAdherenceSummary,
  computeDailyScheduleSlots,
  computeDueScheduleTimes,
  formatClinicDate,
} from "@/core/medications/schedule-calc";
import { db } from "@/lib/db";
import { sendMedicationReminderEmail } from "@/lib/mailer";
import { isWebPushConfigured, sendWebPushNotification } from "@/lib/web-push";
import { recordAuditEvent } from "@/modules/audit/service";
import { isUniqueConstraintError } from "@/modules/patients/code-generator";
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
  let targetPatientId: string | null = null;

  if (actor.role === "CITIZEN") {
    const ownProfile = await db.patientProfile.findUnique({
      where: { userId: actor.userId },
      select: { id: true, userId: true },
    });

    if (!ownProfile) {
      if (query.patientId) {
        throw new ForbiddenError(
          "Citizens can only view their own medication schedule"
        );
      }
      assertAuthorized(actor, "medication:read_schedule", actor.userId);
      return {
        date: clinicDate,
        patientId: null,
        activeItems: [],
        dailyDoses: [],
        adherence7d: computeAdherenceSummary([], now, 7),
        adherence30d: computeAdherenceSummary([], now, 30),
      };
    }

    if (query.patientId && query.patientId !== ownProfile.id) {
      throw new ForbiddenError("Citizens can only view their own medication schedule");
    }

    assertAuthorized(actor, "medication:read_schedule", ownProfile.userId);
    targetPatientId = ownProfile.id;
  } else {
    assertAuthorized(actor, "medication:read_schedule");
    if (!query.patientId) {
      throw new ValidationError("patientId query parameter is required for staff");
    }
    const patient = await db.patientProfile.findUnique({
      where: { id: query.patientId },
      select: { id: true },
    });
    if (!patient) {
      throw new NotFoundError("Patient profile not found");
    }
    targetPatientId = patient.id;

    await recordAuditEvent(db, {
      actorId: actor.userId,
      actorRole: actor.role,
      action: "ADHERENCE_SUMMARY_VIEWED",
      resourceType: "PatientProfile",
      resourceId: patient.id,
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
  const existing = await db.medicationDoseLog.findUnique({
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
  });

  if (!existing) {
    throw new NotFoundError("Medication dose log not found");
  }

  assertAuthorized(actor, "dose:log_own", existing.patient.userId);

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
              pushSubscriptions: {
                select: {
                  id: true,
                  endpoint: true,
                  p256dh: true,
                  auth: true,
                },
              },
            },
          },
        },
      },
    },
  });

  let sentNotifications = 0;
  let failedNotifications = 0;
  let skippedDuplicates = 0;

  for (const dose of dueLogs) {
    const userId = dose.patient.userId;
    if (!userId) {
      continue;
    }

    const snoozeIso =
      dose.status === "SNOOZED" && dose.snoozeUntil
        ? dose.snoozeUntil.toISOString()
        : undefined;

    const title = `Medication reminder: ${dose.prescriptionItem.medicationName}`;
    const body = `Take ${dose.prescriptionItem.medicationName} (${dose.prescriptionItem.dosage}).`;

    for (const channel of channels) {
      const idempotencyKey = buildDoseNotificationIdempotencyKey(
        dose.id,
        channel,
        snoozeIso
      );

      if (channel === "IN_APP") {
        try {
          await db.notification.create({
            data: {
              userId,
              type: "MEDICATION_REMINDER",
              channel,
              title,
              body,
              payloadJson: {
                doseLogId: dose.id,
                scheduledFor: dose.scheduledFor.toISOString(),
              },
              status: "SENT",
              idempotencyKey,
              sentAt: now,
            },
          });
          sentNotifications += 1;
        } catch (error) {
          if (isUniqueConstraintError(error, "idempotencyKey")) {
            skippedDuplicates += 1;
          } else {
            throw error;
          }
        }
        continue;
      }

      if (channel === "EMAIL") {
        const recipientEmail = dose.patient.user?.email;
        if (!recipientEmail) {
          continue;
        }

        let notificationId: string | null = null;
        try {
          const created = await db.notification.create({
            data: {
              userId,
              type: "MEDICATION_REMINDER",
              channel,
              title,
              body,
              payloadJson: {
                doseLogId: dose.id,
                scheduledFor: dose.scheduledFor.toISOString(),
              },
              status: "QUEUED",
              idempotencyKey,
            },
            select: { id: true },
          });
          notificationId = created.id;
        } catch (error) {
          if (isUniqueConstraintError(error, "idempotencyKey")) {
            skippedDuplicates += 1;
            continue;
          }
          throw error;
        }

        try {
          await sendMedicationReminderEmail({
            to: recipientEmail,
            patientName: dose.patient.fullName,
            medicationName: dose.prescriptionItem.medicationName,
            dosage: dose.prescriptionItem.dosage,
            scheduledFor: dose.scheduledFor,
          });
          await db.notification.update({
            where: { id: notificationId },
            data: { status: "SENT", sentAt: new Date() },
          });
          sentNotifications += 1;
        } catch {
          await db.notification.update({
            where: { id: notificationId },
            data: { status: "FAILED" },
          });
          failedNotifications += 1;
        }
        continue;
      }

      if (channel === "WEB_PUSH") {
        const subscriptions = dose.patient.user?.pushSubscriptions ?? [];
        if (subscriptions.length === 0 || !isWebPushConfigured()) {
          continue;
        }

        let notificationId: string | null = null;
        try {
          const created = await db.notification.create({
            data: {
              userId,
              type: "MEDICATION_REMINDER",
              channel,
              title,
              body,
              payloadJson: {
                doseLogId: dose.id,
                scheduledFor: dose.scheduledFor.toISOString(),
              },
              status: "QUEUED",
              idempotencyKey,
            },
            select: { id: true },
          });
          notificationId = created.id;
        } catch (error) {
          if (isUniqueConstraintError(error, "idempotencyKey")) {
            skippedDuplicates += 1;
            continue;
          }
          throw error;
        }

        let anySuccess = false;
        for (const sub of subscriptions) {
          try {
            await sendWebPushNotification(sub, {
              title,
              body,
              url: "/citizen#schedule",
            });
            anySuccess = true;
          } catch (error) {
            const statusCode =
              typeof error === "object" &&
              error !== null &&
              "statusCode" in error
                ? Number((error as { statusCode?: unknown }).statusCode)
                : 0;
            if (statusCode === 404 || statusCode === 410) {
              await db.pushSubscription.deleteMany({ where: { id: sub.id } });
            }
          }
        }

        if (anySuccess) {
          await db.notification.update({
            where: { id: notificationId },
            data: { status: "SENT", sentAt: new Date() },
          });
          sentNotifications += 1;
        } else {
          await db.notification.update({
            where: { id: notificationId },
            data: { status: "FAILED" },
          });
          failedNotifications += 1;
        }
      }
    }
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
