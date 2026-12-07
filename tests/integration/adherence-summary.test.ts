import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ??
  "postgresql://postgres:postgres@127.0.0.1:5432/healthcare_assistant_test?schema=public";

process.env.DATABASE_URL = TEST_DATABASE_URL;
process.env.APP_URL = "http://localhost:3000";
process.env.SESSION_SECRET = "integration-test-session-secret-32chars";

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
import { GET as patientDetailGet } from "@/app/api/v1/patients/[id]/route";

describe("Staff patient adherence summary integration", () => {
  let bhwId = "";
  let patientId = "";

  beforeAll(async () => {
    await db.$connect();
  });

  beforeEach(async () => {
    cookieJar.clear();
    await db.$executeRawUnsafe(
      'TRUNCATE TABLE "AuditLog", "MedicationDoseLog", "PrescriptionItem", "Prescription", "Session", "PatientProfile", "User" RESTART IDENTITY CASCADE'
    );

    const passwordHash = await hashPassword("HealthCare123!");
    const [bhw, doctor, citizen] = await Promise.all([
      db.user.create({
        data: {
          email: "bhw@adh.local",
          passwordHash,
          fullName: "Maria Santos",
          role: "BHW",
        },
      }),
      db.user.create({
        data: {
          email: "doc@adh.local",
          passwordHash,
          fullName: "Dr. Jose Reyes",
          role: "PROFESSIONAL",
        },
      }),
      db.user.create({
        data: {
          email: "cit@adh.local",
          passwordHash,
          fullName: "Juan Dela Cruz",
          role: "CITIZEN",
        },
      }),
    ]);

    bhwId = bhw.id;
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
    patientId = patient.id;

    const rx = await db.prescription.create({
      data: {
        referenceCode: "RX-2026-000001",
        patientId: patient.id,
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
            },
          ],
        },
      },
      include: { items: true },
    });

    const itemId = rx.items[0]?.id ?? "";
    const now = Date.now();
    await db.medicationDoseLog.createMany({
      data: [
        {
          prescriptionItemId: itemId,
          patientId: patient.id,
          scheduledFor: new Date(now - 2 * 24 * 60 * 60 * 1000),
          status: "TAKEN",
          actedAt: new Date(now - 2 * 24 * 60 * 60 * 1000),
        },
        {
          prescriptionItemId: itemId,
          patientId: patient.id,
          scheduledFor: new Date(now - 1 * 24 * 60 * 60 * 1000),
          status: "SKIPPED",
          actedAt: new Date(now - 1 * 24 * 60 * 60 * 1000),
        },
      ],
    });
  });

  afterAll(async () => {
    await db.$disconnect();
  });

  it("includes 7-day and 30-day adherence metrics on staff patient reads and writes ADHERENCE_SUMMARY_VIEWED", async () => {
    const session = await createSession(db, bhwId);
    cookieJar.set(SESSION_COOKIE_NAME, session.rawToken);

    const res = await patientDetailGet(
      new Request(`http://localhost:3000/api/v1/patients/${patientId}`),
      { params: Promise.resolve({ id: patientId }) }
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      adherence?: {
        adherence7d: { adherenceRate: number; takenCount: number; totalCount: number };
        adherence30d: { adherenceRate: number };
      };
    };
    expect(body.adherence?.adherence7d.takenCount).toBe(1);
    expect(body.adherence?.adherence7d.totalCount).toBe(2);
    expect(body.adherence?.adherence7d.adherenceRate).toBe(50);
    expect(body.adherence?.adherence30d.adherenceRate).toBe(50);

    const auditCount = await db.auditLog.count({
      where: {
        action: "ADHERENCE_SUMMARY_VIEWED",
        actorId: bhwId,
        resourceId: patientId,
      },
    });
    expect(auditCount).toBe(1);
  });
});
