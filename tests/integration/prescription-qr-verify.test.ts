import { PDFDocument } from "pdf-lib";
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
import { GET as exportPdfGet } from "@/app/api/v1/prescriptions/[id]/pdf/route";
import { GET as verifyRxGet } from "@/app/api/v1/prescriptions/verify/[referenceCode]/route";

describe("Printed Prescription QR and Verification integration", () => {
  let bhwId = "";
  let adminId = "";
  let citizenAId = "";
  let citizenBId = "";
  let rxId = "";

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
      'TRUNCATE TABLE "AuditLog", "PrescriptionItem", "Prescription", "Session", "PatientProfile", "User" RESTART IDENTITY CASCADE'
    );

    const passwordHash = await hashPassword("HealthCare123!");
    const [bhw, admin, doctor, citizenA, citizenB] = await Promise.all([
      db.user.create({
        data: {
          email: "bhw@qr.local",
          passwordHash,
          fullName: "Maria Santos",
          role: "BHW",
        },
      }),
      db.user.create({
        data: {
          email: "admin@qr.local",
          passwordHash,
          fullName: "Admin",
          role: "ADMIN",
        },
      }),
      db.user.create({
        data: {
          email: "doc@qr.local",
          passwordHash,
          fullName: "Dr. Jose Reyes",
          role: "PROFESSIONAL",
        },
      }),
      db.user.create({
        data: {
          email: "cita@qr.local",
          passwordHash,
          fullName: "Juan Dela Cruz",
          role: "CITIZEN",
        },
      }),
      db.user.create({
        data: {
          email: "citb@qr.local",
          passwordHash,
          fullName: "Pedro Santos",
          role: "CITIZEN",
        },
      }),
    ]);

    bhwId = bhw.id;
    adminId = admin.id;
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
            },
          ],
        },
      },
    });
    rxId = rx.id;
  });

  afterAll(async () => {
    await db.$disconnect();
  });

  it("embeds QR image in exported PDF and verifies reference codes with RBAC + audit log", async () => {
    await actAs(bhwId);
    const pdfRes = await exportPdfGet(
      new Request(`http://localhost:3000/api/v1/prescriptions/${rxId}/pdf`),
      { params: Promise.resolve({ id: rxId }) }
    );
    expect(pdfRes.status).toBe(200);
    const pdfBytes = new Uint8Array(await pdfRes.arrayBuffer());
    const loadedPdf = await PDFDocument.load(pdfBytes);
    expect(loadedPdf.getPageCount()).toBe(1);
    expect(Buffer.from(pdfBytes).toString("latin1")).toContain("/Subtype /Image");

    const bhwVerify = await verifyRxGet(
      new Request("http://localhost:3000/api/v1/prescriptions/verify/rx-2026-000001"),
      { params: Promise.resolve({ referenceCode: "rx-2026-000001" }) }
    );
    expect(bhwVerify.status).toBe(200);
    const bhwVerifyBody = (await bhwVerify.json()) as {
      authentic: boolean;
      prescription: { status: string; referenceCode: string };
    };
    expect(bhwVerifyBody.authentic).toBe(true);
    expect(bhwVerifyBody.prescription.status).toBe("ACTIVE");

    await actAs(citizenAId);
    const ownVerify = await verifyRxGet(
      new Request("http://localhost:3000/api/v1/prescriptions/verify/RX-2026-000001"),
      { params: Promise.resolve({ referenceCode: "RX-2026-000001" }) }
    );
    expect(ownVerify.status).toBe(200);

    await actAs(citizenBId);
    const crossVerify = await verifyRxGet(
      new Request("http://localhost:3000/api/v1/prescriptions/verify/RX-2026-000001"),
      { params: Promise.resolve({ referenceCode: "RX-2026-000001" }) }
    );
    expect(crossVerify.status).toBe(403);

    await actAs(adminId);
    const adminVerify = await verifyRxGet(
      new Request("http://localhost:3000/api/v1/prescriptions/verify/RX-2026-000001"),
      { params: Promise.resolve({ referenceCode: "RX-2026-000001" }) }
    );
    expect(adminVerify.status).toBe(403);

    await actAs(bhwId);
    const missingVerify = await verifyRxGet(
      new Request("http://localhost:3000/api/v1/prescriptions/verify/RX-2026-999999"),
      { params: Promise.resolve({ referenceCode: "RX-2026-999999" }) }
    );
    expect(missingVerify.status).toBe(404);

    const verifiedAuditCount = await db.auditLog.count({
      where: { action: "PRESCRIPTION_VERIFIED", resourceId: rxId },
    });
    expect(verifiedAuditCount).toBe(2);
  });
});
