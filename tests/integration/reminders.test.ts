import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ??
  "postgresql://postgres:postgres@127.0.0.1:5432/healthcare_assistant_test?schema=public";

process.env.DATABASE_URL = TEST_DATABASE_URL;
process.env.APP_URL = "http://localhost:3000";
process.env.SESSION_SECRET = "integration-test-session-secret-32chars";
process.env.INTERNAL_CRON_SECRET = "integration-cron-secret";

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
import { POST as dispatchPost } from "@/app/api/internal/reminders/dispatch/route";
import { GET as scheduleGet } from "@/app/api/v1/medications/schedule/route";
import { POST as logDosePost } from "@/app/api/v1/doses/[id]/log/route";
import { GET as notificationsGet } from "@/app/api/v1/notifications/route";
import { PATCH as notificationReadPatch } from "@/app/api/v1/notifications/[id]/read/route";

describe("Medication Schedule, Idempotent Reminders, and Adherence integration", () => {
  let citizenAId = "";
  let citizenBId = "";
  let patientAId = "";
  let itemId = "";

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
      'TRUNCATE TABLE "AuditLog", "Notification", "MedicationDoseLog", "PrescriptionItem", "Prescription", "Consultation", "Referral", "Appointment", "AvailabilitySlot", "Session", "PatientProfile", "User" RESTART IDENTITY CASCADE'
    );

    const passwordHash = await hashPassword("HealthCare123!");
    const bhw = await db.user.create({
      data: {
        email: "bhw@test.local",
        passwordHash,
        fullName: "Maria Santos",
        role: "BHW",
      },
    });
    const doctor = await db.user.create({
      data: {
        email: "doctor@test.local",
        passwordHash,
        fullName: "Dr. Jose Reyes",
        role: "PROFESSIONAL",
      },
    });
    const citizenA = await db.user.create({
      data: {
        email: "citizena@test.local",
        passwordHash,
        fullName: "Juan Dela Cruz",
        role: "CITIZEN",
      },
    });
    const citizenB = await db.user.create({
      data: {
        email: "citizenb@test.local",
        passwordHash,
        fullName: "Pedro Santos",
        role: "CITIZEN",
      },
    });

    citizenAId = citizenA.id;
    citizenBId = citizenB.id;

    const patientA = await db.patientProfile.create({
      data: {
        userId: citizenA.id,
        patientCode: "BHC-2026-0001",
        fullName: "Juan Dela Cruz",
        birthDate: new Date("1962-05-14T00:00:00.000Z"),
        sex: "MALE",
        createdById: bhw.id,
      },
    });
    patientAId = patientA.id;

    const rx = await db.prescription.create({
      data: {
        referenceCode: "RX-2026-000001",
        patientId: patientA.id,
        professionalId: doctor.id,
        status: "ACTIVE",
        items: {
          create: [
            {
              medicationName: "Amlodipine",
              dosage: "5mg",
              frequency: "Once daily",
              scheduleTimes: ["08:00"],
              startDate: new Date("2026-12-01T00:00:00.000Z"),
              endDate: new Date("2026-12-31T00:00:00.000Z"),
              reminderEnabled: true,
            },
          ],
        },
      },
      include: { items: true },
    });
    itemId = rx.items[0]?.id ?? "";
  });

  afterAll(async () => {
    await db.$disconnect();
  });

  it("rejects unauthorized internal dispatch and avoids duplicates across repeated ticks", async () => {
    const unauthorized = await dispatchPost(
      new Request("http://localhost:3000/api/internal/reminders/dispatch", {
        method: "POST",
        headers: { "x-internal-secret": "wrong-secret" },
      })
    );
    expect(unauthorized.status).toBe(401);

    const dueNow = "2026-12-10T00:02:00.000Z";
    const first = await dispatchPost(
      new Request("http://localhost:3000/api/internal/reminders/dispatch", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-internal-secret": "integration-cron-secret",
        },
        body: JSON.stringify({ now: dueNow }),
      })
    );
    expect(first.status).toBe(200);
    const firstBody = (await first.json()) as {
      createdDoseLogs: number;
      sentNotifications: number;
      skippedDuplicates: number;
    };
    expect(firstBody.createdDoseLogs).toBe(1);
    expect(firstBody.sentNotifications).toBeGreaterThanOrEqual(1);
    expect(firstBody.skippedDuplicates).toBe(0);

    const second = await dispatchPost(
      new Request("http://localhost:3000/api/internal/reminders/dispatch", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-internal-secret": "integration-cron-secret",
        },
        body: JSON.stringify({ now: dueNow }),
      })
    );
    expect(second.status).toBe(200);
    const secondBody = (await second.json()) as {
      createdDoseLogs: number;
      sentNotifications: number;
      skippedDuplicates: number;
    };
    expect(secondBody.createdDoseLogs).toBe(0);
    expect(secondBody.sentNotifications).toBe(0);
    expect(secondBody.skippedDuplicates).toBeGreaterThanOrEqual(1);

    expect(await db.medicationDoseLog.count()).toBe(1);
    expect(
      await db.notification.count({ where: { channel: "IN_APP" } })
    ).toBe(1);
  });

  it("reads schedule, snoozes and re-notifies on wakeup, logs TAKEN, and enforces citizen ownership", async () => {
    const dose = await db.medicationDoseLog.create({
      data: {
        prescriptionItemId: itemId,
        patientId: patientAId,
        scheduledFor: new Date("2026-12-10T00:00:00.000Z"),
        status: "PENDING",
      },
    });

    await actAs(citizenBId);
    const crossSchedule = await scheduleGet(
      new Request(
        `http://localhost:3000/api/v1/medications/schedule?date=2026-12-10&patientId=${patientAId}`
      )
    );
    expect(crossSchedule.status).toBe(403);

    const crossDose = await logDosePost(
      new Request(`http://localhost:3000/api/v1/doses/${dose.id}/log`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "TAKEN" }),
      }),
      { params: Promise.resolve({ id: dose.id }) }
    );
    expect(crossDose.status).toBe(403);

    await actAs(citizenAId);
    const scheduleRes = await scheduleGet(
      new Request("http://localhost:3000/api/v1/medications/schedule?date=2026-12-10")
    );
    expect(scheduleRes.status).toBe(200);
    const scheduleBody = (await scheduleRes.json()) as {
      dailyDoses: Array<{ doseLogId: string; status: string }>;
    };
    expect(scheduleBody.dailyDoses).toHaveLength(1);
    expect(scheduleBody.dailyDoses[0]?.doseLogId).toBe(dose.id);

    const snoozeRes = await logDosePost(
      new Request(`http://localhost:3000/api/v1/doses/${dose.id}/log`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "SNOOZED", snoozeMinutes: 15 }),
      }),
      { params: Promise.resolve({ id: dose.id }) }
    );
    expect(snoozeRes.status).toBe(200);

    const futureWakeup = new Date(Date.now() + 20 * 60 * 1000).toISOString();
    const wakeupDispatch = await dispatchPost(
      new Request("http://localhost:3000/api/internal/reminders/dispatch", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-internal-secret": "integration-cron-secret",
        },
        body: JSON.stringify({ now: futureWakeup }),
      })
    );
    expect(wakeupDispatch.status).toBe(200);
    const wakeupBody = (await wakeupDispatch.json()) as { sentNotifications: number };
    expect(wakeupBody.sentNotifications).toBeGreaterThanOrEqual(1);

    const takenRes = await logDosePost(
      new Request(`http://localhost:3000/api/v1/doses/${dose.id}/log`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "TAKEN" }),
      }),
      { params: Promise.resolve({ id: dose.id }) }
    );
    expect(takenRes.status).toBe(200);

    const notifListRes = await notificationsGet();
    expect(notifListRes.status).toBe(200);
    const notifListBody = (await notifListRes.json()) as {
      notifications: Array<{ id: string }>;
      unreadCount: number;
    };
    expect(notifListBody.unreadCount).toBe(1);

    const notifId = notifListBody.notifications[0]?.id ?? "";
    const readRes = await notificationReadPatch(
      new Request(`http://localhost:3000/api/v1/notifications/${notifId}/read`, {
        method: "PATCH",
      }),
      { params: Promise.resolve({ id: notifId }) }
    );
    expect(readRes.status).toBe(200);
  });
});
