import type { AppointmentStatus, Prisma, PrismaClient } from "@prisma/client";
import { assertAuthorized, type ActorContext } from "@/core/auth/rbac";
import { NotFoundError } from "@/core/errors";
import {
  buildDoseNotificationIdempotencyKey,
  type ReminderChannel,
} from "@/core/medications/idempotency";
import { formatClinicDateTime } from "@/core/time/clinic-clock";
import { db } from "@/lib/db";
import { isUniqueConstraintError } from "@/lib/db-errors";
import {
  defaultNotificationTransport,
  type NotificationTransport,
  type PushSubscriptionTarget,
} from "@/modules/notifications/transport";
import { prunePushSubscriptions } from "@/modules/push/service";

type NotificationDbClient = Prisma.TransactionClient | PrismaClient;

export async function createAppointmentNotification(
  client: NotificationDbClient,
  input: {
    userId: string;
    appointmentId: string;
    status: AppointmentStatus;
    scheduledAt: Date;
    reason: string;
  }
) {
  const now = new Date();
  const idempotencyKey = `appt:${input.appointmentId}:${input.status}:${now.getTime()}`;
  const statusLabel = input.status.replace("_", " ").toLowerCase();

  await client.notification.create({
    data: {
      userId: input.userId,
      type: "APPOINTMENT_UPDATE",
      channel: "IN_APP",
      title: `Appointment ${statusLabel}`,
      body: `Your appointment (${input.reason}) for ${formatClinicDateTime(input.scheduledAt)} is now ${input.status}.`,
      payloadJson: {
        appointmentId: input.appointmentId,
        status: input.status,
        scheduledAt: input.scheduledAt.toISOString(),
      },
      status: "SENT",
      idempotencyKey,
      sentAt: now,
    },
  });
}

export async function listUserNotifications(actor: ActorContext) {
  assertAuthorized(actor, "notification:manage_own");

  const [notifications, unreadCount] = await Promise.all([
    db.notification.findMany({
      where: {
        userId: actor.userId,
        channel: "IN_APP",
      },
      orderBy: { createdAt: "desc" },
      take: 30,
      select: {
        id: true,
        type: true,
        channel: true,
        title: true,
        body: true,
        payloadJson: true,
        status: true,
        sentAt: true,
        readAt: true,
        createdAt: true,
      },
    }),
    db.notification.count({
      where: {
        userId: actor.userId,
        channel: "IN_APP",
        readAt: null,
      },
    }),
  ]);

  return { notifications, unreadCount };
}

export async function markNotificationRead(
  actor: ActorContext,
  notificationId: string
) {
  assertAuthorized(actor, "notification:manage_own");

  const existing = await db.notification.findUnique({
    where: { id: notificationId },
    select: { id: true, userId: true, readAt: true },
  });

  if (!existing || existing.userId !== actor.userId) {
    throw new NotFoundError("Notification not found");
  }

  const now = existing.readAt ?? new Date();
  const notification = await db.notification.update({
    where: { id: existing.id },
    data: {
      status: "READ",
      readAt: now,
    },
    select: {
      id: true,
      status: true,
      readAt: true,
    },
  });

  return { notification };
}

export interface ReminderDeliveryIntent {
  doseLogId: string;
  userId: string;
  recipientEmail: string | null;
  patientName: string;
  medicationName: string;
  dosage: string;
  scheduledFor: Date;
  snoozeUntilIso?: string;
  title: string;
  body: string;
  payloadJson: Prisma.InputJsonValue;
  pushSubscriptions: PushSubscriptionTarget[];
}

export interface DeliveryCounts {
  sentNotifications: number;
  failedNotifications: number;
  skippedDuplicates: number;
}

type ChannelOutcome = "SENT" | "FAILED" | "SKIPPED";

async function deliverChannelOutbox(params: {
  userId: string;
  channel: ReminderChannel;
  title: string;
  body: string;
  payloadJson: Prisma.InputJsonValue;
  idempotencyKey: string;
  now: Date;
  deliverExternal?: () => Promise<boolean>;
}): Promise<ChannelOutcome> {
  const isExternal = params.deliverExternal !== undefined;
  let notificationId: string;

  try {
    const created = await db.notification.create({
      data: {
        userId: params.userId,
        type: "MEDICATION_REMINDER",
        channel: params.channel,
        title: params.title,
        body: params.body,
        payloadJson: params.payloadJson,
        status: isExternal ? "QUEUED" : "SENT",
        idempotencyKey: params.idempotencyKey,
        ...(isExternal ? {} : { sentAt: params.now }),
      },
      select: { id: true },
    });
    notificationId = created.id;
  } catch (error) {
    if (isUniqueConstraintError(error, "idempotencyKey")) {
      return "SKIPPED";
    }
    throw error;
  }

  if (!params.deliverExternal) {
    return "SENT";
  }

  let succeeded = false;
  try {
    succeeded = await params.deliverExternal();
  } catch {
    succeeded = false;
  }

  if (succeeded) {
    await db.notification.update({
      where: { id: notificationId },
      data: { status: "SENT", sentAt: new Date() },
    });
    return "SENT";
  }

  await db.notification.update({
    where: { id: notificationId },
    data: { status: "FAILED" },
  });
  return "FAILED";
}

function getPushErrorStatusCode(error: unknown): number {
  if (typeof error === "object" && error !== null && "statusCode" in error) {
    return Number((error as { statusCode?: unknown }).statusCode) || 0;
  }
  return 0;
}

export async function deliverReminderIntent(
  intent: ReminderDeliveryIntent,
  channels: readonly ReminderChannel[],
  now: Date,
  transport: NotificationTransport = defaultNotificationTransport
): Promise<DeliveryCounts> {
  const counts: DeliveryCounts = {
    sentNotifications: 0,
    failedNotifications: 0,
    skippedDuplicates: 0,
  };

  for (const channel of channels) {
    const idempotencyKey = buildDoseNotificationIdempotencyKey(
      intent.doseLogId,
      channel,
      intent.snoozeUntilIso
    );

    let outcome: ChannelOutcome | null = null;

    if (channel === "IN_APP") {
      outcome = await deliverChannelOutbox({
        userId: intent.userId,
        channel,
        title: intent.title,
        body: intent.body,
        payloadJson: intent.payloadJson,
        idempotencyKey,
        now,
      });
    } else if (channel === "EMAIL") {
      const recipientEmail = intent.recipientEmail;
      if (!recipientEmail) {
        continue;
      }
      outcome = await deliverChannelOutbox({
        userId: intent.userId,
        channel,
        title: intent.title,
        body: intent.body,
        payloadJson: intent.payloadJson,
        idempotencyKey,
        now,
        deliverExternal: async () => {
          await transport.sendReminderEmail({
            to: recipientEmail,
            patientName: intent.patientName,
            medicationName: intent.medicationName,
            dosage: intent.dosage,
            scheduledFor: intent.scheduledFor,
          });
          return true;
        },
      });
    } else if (channel === "WEB_PUSH") {
      if (
        intent.pushSubscriptions.length === 0 ||
        !transport.isWebPushConfigured()
      ) {
        continue;
      }
      outcome = await deliverChannelOutbox({
        userId: intent.userId,
        channel,
        title: intent.title,
        body: intent.body,
        payloadJson: intent.payloadJson,
        idempotencyKey,
        now,
        deliverExternal: async () => {
          let anySuccess = false;
          const deadSubscriptionIds: string[] = [];

          for (const subscription of intent.pushSubscriptions) {
            try {
              await transport.sendWebPush(subscription, {
                title: intent.title,
                body: intent.body,
                url: "/citizen#schedule",
              });
              anySuccess = true;
            } catch (error) {
              const statusCode = getPushErrorStatusCode(error);
              if (statusCode === 404 || statusCode === 410) {
                deadSubscriptionIds.push(subscription.id);
              }
            }
          }

          await prunePushSubscriptions(deadSubscriptionIds);
          return anySuccess;
        },
      });
    }

    if (outcome === "SENT") counts.sentNotifications += 1;
    else if (outcome === "FAILED") counts.failedNotifications += 1;
    else if (outcome === "SKIPPED") counts.skippedDuplicates += 1;
  }

  return counts;
}
