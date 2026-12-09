import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import * as webpush from "web-push";

const vapidKeys = webpush.generateVAPIDKeys();

process.env.INTERNAL_CRON_SECRET = "integration-cron-secret";
process.env.SMTP_HOST = "127.0.0.1";
process.env.SMTP_PORT = "1025";
process.env.SMTP_FROM = "no-reply@barangay-health.local";
process.env.VAPID_PUBLIC_KEY = vapidKeys.publicKey;
process.env.VAPID_PRIVATE_KEY = vapidKeys.privateKey;
process.env.VAPID_SUBJECT = "mailto:admin@barangay-health.local";

import { db } from "@/lib/db";
import {
  DELETE as unsubscribePushDelete,
  GET as pushStatusGet,
  POST as subscribePushPost,
} from "@/app/api/v1/push/subscribe/route";
import { dispatchDueReminders } from "@/modules/reminders/service";
import type { NotificationTransport } from "@/modules/notifications/transport";
import { actAs, getFixturePasswordHash, resetDatabase } from "./harness";

describe("Multi-channel Email (Mailpit) and Web Push reminders integration", () => {
  let citizenId = "";

  beforeAll(async () => {
    await db.$connect();
  });

  beforeEach(async () => {
    await resetDatabase();

    const passwordHash = await getFixturePasswordHash();
    const bhw = await db.user.create({
      data: {
        email: "bhw@multi.local",
        passwordHash,
        fullName: "Maria Santos",
        role: "BHW",
      },
    });
    const doctor = await db.user.create({
      data: {
        email: "doc@multi.local",
        passwordHash,
        fullName: "Dr. Jose Reyes",
        role: "PROFESSIONAL",
      },
    });
    const citizen = await db.user.create({
      data: {
        email: "citizen-mailpit@multi.local",
        passwordHash,
        fullName: "Juan Dela Cruz",
        role: "CITIZEN",
      },
    });
    citizenId = citizen.id;

    const patient = await db.patientProfile.create({
      data: {
        userId: citizen.id,
        patientCode: "BHC-2026-0001",
        fullName: "Juan Dela Cruz",
        birthDate: new Date("1962-05-14T00:00:00.000Z"),
        sex: "MALE",
        createdById: bhw.id,
      },
    });

    await db.prescription.create({
      data: {
        referenceCode: "RX-2026-000001",
        patientId: patient.id,
        professionalId: doctor.id,
        status: "ACTIVE",
        items: {
          create: [
            {
              medicationName: "Metformin",
              dosage: "500mg",
              frequency: "Once daily",
              scheduleTimes: ["08:00"],
              startDate: new Date("2026-12-01T00:00:00.000Z"),
              endDate: new Date("2026-12-31T00:00:00.000Z"),
              reminderEnabled: true,
            },
          ],
        },
      },
    });
  });

  afterAll(async () => {
    await db.$disconnect();
  });

  it("manages push subscriptions, delivers SMTP email to Mailpit, and isolates push failures", async () => {
    await actAs(citizenId);

    const statusBefore = await pushStatusGet();
    expect(statusBefore.status).toBe(200);
    const statusBeforeBody = (await statusBefore.json()) as {
      vapidPublicKey: string | null;
      subscribedCount: number;
    };
    expect(statusBeforeBody.vapidPublicKey).toBe(vapidKeys.publicKey);
    expect(statusBeforeBody.subscribedCount).toBe(0);

    const subEndpoint = "http://127.0.0.1:9/unreachable-push-endpoint";
    const subRes = await subscribePushPost(
      new Request("http://localhost:3000/api/v1/push/subscribe", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          endpoint: subEndpoint,
          keys: {
            p256dh:
              "BEl62iUYgUivxIkv69yViEuiBIa-Ib9-SkvMeAtA3LFgDzkrxZJjSgSnfckjBJuBkr3qBUYIHBQFLXYp5Nksh8",
            auth: "tBHItJI5svbpez7KI4CCXg",
          },
        }),
      })
    );
    expect(subRes.status).toBe(201);

    const dispatchResult = await dispatchDueReminders({
      now: new Date("2026-12-10T00:02:00.000Z"),
      channels: ["IN_APP", "EMAIL", "WEB_PUSH"],
    });
    expect(dispatchResult.sentNotifications).toBe(2);
    expect(dispatchResult.failedNotifications).toBe(1);

    const notifications = await db.notification.findMany({
      where: { userId: citizenId },
      orderBy: { channel: "asc" },
      select: { channel: true, status: true },
    });
    expect(notifications).toEqual([
      { channel: "IN_APP", status: "SENT" },
      { channel: "WEB_PUSH", status: "FAILED" },
      { channel: "EMAIL", status: "SENT" },
    ]);

    const mailpitRes = await fetch("http://127.0.0.1:8025/api/v1/messages");
    expect(mailpitRes.status).toBe(200);
    const mailpitBody = (await mailpitRes.json()) as {
      messages: Array<{ Subject: string; To: Array<{ Address: string }> }>;
    };
    const foundEmail = mailpitBody.messages.some(
      (msg) =>
        msg.Subject.includes("Metformin") &&
        msg.To.some((to) => to.Address === "citizen-mailpit@multi.local")
    );
    expect(foundEmail).toBe(true);

    const unsubRes = await unsubscribePushDelete(
      new Request("http://localhost:3000/api/v1/push/subscribe", {
        method: "DELETE",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ endpoint: subEndpoint }),
      })
    );
    expect(unsubRes.status).toBe(200);
  });

  it("delivers web push via transport seam, handles partial multi-device delivery, and prunes 404/410 subscriptions", async () => {
    const patient = await db.patientProfile.findUniqueOrThrow({
      where: { userId: citizenId },
      select: { id: true },
    });

    const prof = await db.user.create({
      data: {
        email: "prof-push@multi.local",
        passwordHash: await getFixturePasswordHash(),
        fullName: "Dr. Push Test",
        role: "PROFESSIONAL",
        status: "ACTIVE",
      },
      select: { id: true },
    });

    await db.prescription.create({
      data: {
        referenceCode: "RX-2026-990002",
        patientId: patient.id,
        professionalId: prof.id,
        status: "ACTIVE",
        items: {
          create: {
            medicationName: "Amlodipine",
            dosage: "5mg",
            frequency: "Once daily",
            scheduleTimes: ["09:00"],
            startDate: new Date("2026-12-01T00:00:00.000Z"),
            reminderEnabled: true,
          },
        },
      },
    });

    await db.pushSubscription.createMany({
      data: [
        {
          userId: citizenId,
          endpoint: "https://push.local/active-device",
          p256dh: "key-active",
          auth: "auth-active",
        },
        {
          userId: citizenId,
          endpoint: "https://push.local/gone-device-410",
          p256dh: "key-gone",
          auth: "auth-gone",
        },
      ],
    });

    const partialTransport: NotificationTransport = {
      sendReminderEmail: async () => {},
      isWebPushConfigured: () => true,
      sendWebPush: async (sub) => {
        if (sub.endpoint.endsWith("gone-device-410")) {
          throw { statusCode: 410 };
        }
      },
    };

    const partialResult = await dispatchDueReminders({
      now: new Date("2026-12-10T01:02:00.000Z"),
      channels: ["WEB_PUSH"],
      transport: partialTransport,
    });

    expect(partialResult.sentNotifications).toBe(1);
    expect(partialResult.failedNotifications).toBe(0);

    const remainingAfterPartial = await db.pushSubscription.findMany({
      where: { userId: citizenId },
      select: { endpoint: true },
    });
    expect(remainingAfterPartial).toEqual([
      { endpoint: "https://push.local/active-device" },
    ]);

    const deadOnlyTransport: NotificationTransport = {
      sendReminderEmail: async () => {},
      isWebPushConfigured: () => true,
      sendWebPush: async () => {
        throw { statusCode: 404 };
      },
    };

    const deadResult = await dispatchDueReminders({
      now: new Date("2026-12-11T01:02:00.000Z"),
      channels: ["WEB_PUSH"],
      transport: deadOnlyTransport,
    });

    expect(deadResult.sentNotifications).toBe(0);
    expect(deadResult.failedNotifications).toBe(1);

    const remainingAfterDead = await db.pushSubscription.findMany({
      where: { userId: citizenId },
    });
    expect(remainingAfterDead).toHaveLength(0);
  });
});
