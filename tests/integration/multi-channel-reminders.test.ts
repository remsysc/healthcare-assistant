import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import * as webpush from "web-push";

const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ??
  "postgresql://postgres:postgres@127.0.0.1:5432/healthcare_assistant_test?schema=public";

const vapidKeys = webpush.generateVAPIDKeys();

process.env.DATABASE_URL = TEST_DATABASE_URL;
process.env.APP_URL = "http://localhost:3000";
process.env.SESSION_SECRET = "integration-test-session-secret-32chars";
process.env.INTERNAL_CRON_SECRET = "integration-cron-secret";
process.env.SMTP_HOST = "127.0.0.1";
process.env.SMTP_PORT = "1025";
process.env.SMTP_FROM = "no-reply@barangay-health.local";
process.env.VAPID_PUBLIC_KEY = vapidKeys.publicKey;
process.env.VAPID_PRIVATE_KEY = vapidKeys.privateKey;
process.env.VAPID_SUBJECT = "mailto:admin@barangay-health.local";

const cookieJar = new Map<string, string>();

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get(name: string) {
      const value = cookieJar.get(name);
      return value !== undefined ? { name, value } : undefined;
    },
  }),
}));

import { db } from "@/lib/db";
import { hashPassword } from "@/modules/auth/password";
import { createSession, SESSION_COOKIE_NAME } from "@/modules/auth/session";
import {
  DELETE as unsubscribePushDelete,
  GET as pushStatusGet,
  POST as subscribePushPost,
} from "@/app/api/v1/push/subscribe/route";
import { dispatchDueReminders } from "@/modules/reminders/service";

describe("Multi-channel Email (Mailpit) and Web Push reminders integration", () => {
  let citizenId = "";

  async function actAs(userId: string) {
    cookieJar.clear();
    const session = await createSession(db, userId);
    cookieJar.set(SESSION_COOKIE_NAME, session.rawToken);
  }

  beforeAll(async () => {
    await db.$connect();
  });

  beforeEach(async () => {
    cookieJar.clear();
    await db.$executeRawUnsafe(
      'TRUNCATE TABLE "AuditLog", "PushSubscription", "Notification", "MedicationDoseLog", "PrescriptionItem", "Prescription", "Consultation", "Referral", "Appointment", "AvailabilitySlot", "Session", "PatientProfile", "User" RESTART IDENTITY CASCADE'
    );

    const passwordHash = await hashPassword("HealthCare123!");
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
});
