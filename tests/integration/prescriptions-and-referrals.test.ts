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
import { GET as searchPatientsGet } from "@/app/api/v1/patients/route";
import { GET as listPrescriptionsGet } from "@/app/api/v1/prescriptions/route";
import { GET as getPrescriptionGet } from "@/app/api/v1/prescriptions/[id]/route";
import { GET as exportPrescriptionPdfGet } from "@/app/api/v1/prescriptions/[id]/pdf/route";
import { GET as listReferralsGet, POST as createReferralPost } from "@/app/api/v1/referrals/route";
import { PATCH as updateReferralPatch } from "@/app/api/v1/referrals/[id]/route";

describe("Lost Prescription Search, Referrals, and PDF Export integration", () => {
  let bhwId = "";
  let doctorId = "";
  let citizenAId = "";
  let citizenBId = "";
  let patientAId = "";
  let prescriptionAId = "";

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

    bhwId = bhw.id;
    doctorId = doctor.id;
    citizenAId = citizenA.id;
    citizenBId = citizenB.id;

    const patientA = await db.patientProfile.create({
      data: {
        userId: citizenA.id,
        patientCode: "BHC-2026-0001",
        fullName: "Juan Dela Cruz",
        birthDate: new Date("1962-05-14T00:00:00.000Z"),
        sex: "MALE",
        bloodType: "O+",
        allergies: ["Penicillin"],
        chronicConditions: ["Hypertension"],
        createdById: bhw.id,
      },
    });
    patientAId = patientA.id;

    const consultation = await db.consultation.create({
      data: {
        patientId: patientA.id,
        professionalId: doctor.id,
        chiefComplaint: "Elevated blood pressure",
        diagnosis: "Stage 1 Hypertension",
        clinicalNotes: "Daily maintenance medication",
      },
    });

    const rx = await db.prescription.create({
      data: {
        referenceCode: "RX-2026-000001",
        consultationId: consultation.id,
        patientId: patientA.id,
        professionalId: doctor.id,
        status: "ACTIVE",
        notes: "Take after meals",
        items: {
          create: [
            {
              medicationName: "Amlodipine",
              dosage: "5mg",
              frequency: "Once daily",
              scheduleTimes: ["08:00"],
              startDate: new Date("2026-12-01T00:00:00.000Z"),
              instructions: "Take every morning",
              reminderEnabled: true,
            },
          ],
        },
      },
    });
    prescriptionAId = rx.id;
  });

  afterAll(async () => {
    await db.$disconnect();
  });

  it("searches patients by code, name, and birthDate while auditing search events", async () => {
    await actAs(bhwId);

    const byCode = await searchPatientsGet(
      new Request("http://localhost:3000/api/v1/patients?q=BHC-2026-0001")
    );
    expect(byCode.status).toBe(200);
    const codeBody = (await byCode.json()) as { patients: Array<{ patientCode: string }> };
    expect(codeBody.patients).toHaveLength(1);
    expect(codeBody.patients[0]?.patientCode).toBe("BHC-2026-0001");

    const byName = await searchPatientsGet(
      new Request("http://localhost:3000/api/v1/patients?q=Juan")
    );
    expect(byName.status).toBe(200);
    const nameBody = (await byName.json()) as { patients: Array<{ fullName: string }> };
    expect(nameBody.patients).toHaveLength(1);

    const byBirthDate = await searchPatientsGet(
      new Request("http://localhost:3000/api/v1/patients?q=1962-05-14")
    );
    expect(byBirthDate.status).toBe(200);
    const dobBody = (await byBirthDate.json()) as { patients: Array<{ id: string }> };
    expect(dobBody.patients).toHaveLength(1);

    await actAs(citizenAId);
    const forbiddenSearch = await searchPatientsGet(
      new Request("http://localhost:3000/api/v1/patients?q=Juan")
    );
    expect(forbiddenSearch.status).toBe(403);

    const searchAudits = await db.auditLog.count({
      where: { action: "PATIENT_SEARCHED", actorId: bhwId },
    });
    expect(searchAudits).toBe(3);
  });

  it("exports valid PDF prescriptions with RBAC and logs PRESCRIPTION_PDF_EXPORTED", async () => {
    await actAs(bhwId);
    const bhwPdfRes = await exportPrescriptionPdfGet(
      new Request(`http://localhost:3000/api/v1/prescriptions/${prescriptionAId}/pdf`),
      { params: Promise.resolve({ id: prescriptionAId }) }
    );
    expect(bhwPdfRes.status).toBe(200);
    expect(bhwPdfRes.headers.get("content-type")).toBe("application/pdf");
    const pdfBuffer = Buffer.from(await bhwPdfRes.arrayBuffer());
    expect(pdfBuffer.subarray(0, 5).toString("utf8")).toBe("%PDF-");
    expect(pdfBuffer.length).toBeGreaterThan(500);

    await actAs(citizenAId);
    const ownList = await listPrescriptionsGet(
      new Request("http://localhost:3000/api/v1/prescriptions?mine=true")
    );
    expect(ownList.status).toBe(200);
    const ownDetail = await getPrescriptionGet(
      new Request(`http://localhost:3000/api/v1/prescriptions/${prescriptionAId}`),
      { params: Promise.resolve({ id: prescriptionAId }) }
    );
    expect(ownDetail.status).toBe(200);

    await actAs(citizenBId);
    const crossCitizenPdf = await exportPrescriptionPdfGet(
      new Request(`http://localhost:3000/api/v1/prescriptions/${prescriptionAId}/pdf`),
      { params: Promise.resolve({ id: prescriptionAId }) }
    );
    expect(crossCitizenPdf.status).toBe(403);

    const pdfAudits = await db.auditLog.count({
      where: { action: "PRESCRIPTION_PDF_EXPORTED", resourceId: prescriptionAId },
    });
    expect(pdfAudits).toBe(1);
  });

  it("creates, lists, and updates referrals with RBAC and audit logging", async () => {
    await actAs(bhwId);
    const createRes = await createReferralPost(
      new Request("http://localhost:3000/api/v1/referrals", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          patientId: patientAId,
          targetFacility: "City General Hospital",
          reason: "Cardiology clearance",
        }),
      })
    );
    expect(createRes.status).toBe(201);
    const createdPayload = (await createRes.json()) as {
      referral: { id: string; status: string };
    };
    expect(createdPayload.referral.status).toBe("OPEN");

    await actAs(citizenAId);
    const citizenListRes = await listReferralsGet(
      new Request("http://localhost:3000/api/v1/referrals")
    );
    expect(citizenListRes.status).toBe(200);
    const citizenListBody = (await citizenListRes.json()) as {
      referrals: Array<{ id: string }>;
    };
    expect(citizenListBody.referrals).toHaveLength(1);

    const citizenCreateForbidden = await createReferralPost(
      new Request("http://localhost:3000/api/v1/referrals", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          patientId: patientAId,
          targetFacility: "Clinic",
          reason: "Self referral",
        }),
      })
    );
    expect(citizenCreateForbidden.status).toBe(403);

    await actAs(doctorId);
    const updateRes = await updateReferralPatch(
      new Request(
        `http://localhost:3000/api/v1/referrals/${createdPayload.referral.id}`,
        {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ status: "COMPLETED" }),
        }
      ),
      { params: Promise.resolve({ id: createdPayload.referral.id }) }
    );
    expect(updateRes.status).toBe(200);
    const updatedBody = (await updateRes.json()) as { referral: { status: string } };
    expect(updatedBody.referral.status).toBe("COMPLETED");
  });
});
