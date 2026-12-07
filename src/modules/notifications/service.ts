import type { AppointmentStatus, Prisma, PrismaClient } from "@prisma/client";
import { assertAuthorized, type ActorContext } from "@/core/auth/rbac";
import { NotFoundError } from "@/core/errors";
import { db } from "@/lib/db";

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
      body: `Your appointment (${input.reason}) for ${input.scheduledAt.toISOString().slice(0, 16).replace("T", " ")} UTC is now ${input.status}.`,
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
