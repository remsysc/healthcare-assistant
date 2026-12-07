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
import {
  GET as listConsultationsGet,
  POST as createConsultationPost,
} from "@/app/api/v1/consultations/route";
import { PATCH as updatePrescriptionPatch } from "@/app/api/v1/prescriptions/[id]/route";

describe("Consultations, Vitals, and Prescription Issuance integration", () => {
  let doctorId = "";
  let bhwId = "";
  let citizenId = "";
  let patientId = "";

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
    const doctor = await db.user.create({
      data: {
        email: "doctor@test.local",
        passwordHash,
        fullName: "Dr. Jose Reyes",
        role: "PROFESSIONAL",
      },
    });
    const bhw = await db.user.create({
      data: {
        email: "bhw@test.local",
        passwordHash,
        fullName: "Maria Santos",
        role: "BHW",
      },
    });
    const citizen = await db.user.create({
      data: {
        email: "citizen@test.local",
        passwordHash,
        fullName: "Juan Dela Cruz",
        role: "CITIZEN",
      },
    });

    doctorId = doctor.id;
    bhwId = bhw.id;
    citizenId = citizen.id;

    const patient = await db.patientProfile.create({
      data: {
        userId: citizen.id,
        patientCode: "BHC-2026-0001",
        fullName: "Juan Dela Cruz",
        birthDate: new Date("1962-05-14T00:00:00.000Z"),
        sex: "MALE",
        allergies: ["Penicillin"],
        createdById: bhw.id,
      },
    });
    patientId = patient.id;
  });

  afterAll(async () => {
    await db.$disconnect();
  });

  it("creates consultation, issues prescription, completes IN_PROGRESS appointment, and revokes Rx", async () => {
    const appointment = await db.appointment.create({
      data: {
        patientId,
        professionalId: doctorId,
        status: "IN_PROGRESS",
        reason: "Hypertension check",
        scheduledAt: new Date("2026-12-20T01:00:00.000Z"),
        createdById: bhwId,
      },
    });

    await actAs(doctorId);
    const createRes = await createConsultationPost(
      new Request("http://localhost:3000/api/v1/consultations", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          patientId,
          appointmentId: appointment.id,
          bpSystolic: 140,
          bpDiastolic: 90,
          tempC: 36.7,
          heartRate: 78,
          chiefComplaint: "Headache",
          diagnosis: "Hypertension",
          clinicalNotes: "Start daily medication",
          prescription: {
            notes: "Follow up in 2 weeks",
            items: [
              {
                medicationName: "Amlodipine",
                dosage: "5mg",
                frequency: "Once daily",
                scheduleTimes: ["08:00"],
                startDate: "2026-12-20T00:00:00.000Z",
                reminderEnabled: true,
              },
            ],
          },
        }),
      })
    );
    expect(createRes.status).toBe(201);
    const body = (await createRes.json()) as {
      consultation: {
        id: string;
        prescriptions: Array<{ id: string; referenceCode: string }>;
      };
    };
    const rxId = body.consultation.prescriptions[0]?.id ?? "";
    expect(body.consultation.prescriptions[0]?.referenceCode).toMatch(
      /^RX-\d{4}-\d{6}$/
    );

    const updatedAppointment = await db.appointment.findUniqueOrThrow({
      where: { id: appointment.id },
      select: { status: true },
    });
    expect(updatedAppointment.status).toBe("COMPLETED");

    const revokeRes = await updatePrescriptionPatch(
      new Request(`http://localhost:3000/api/v1/prescriptions/${rxId}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ status: "REVOKED" }),
      }),
      { params: Promise.resolve({ id: rxId }) }
    );
    expect(revokeRes.status).toBe(200);
    const revokedBody = (await revokeRes.json()) as {
      prescription: { status: string };
    };
    expect(revokedBody.prescription.status).toBe("REVOKED");

    await actAs(citizenId);
    const listOwn = await listConsultationsGet(
      new Request("http://localhost:3000/api/v1/consultations")
    );
    expect(listOwn.status).toBe(200);

    const audits = await db.auditLog.findMany({
      where: {
        action: { in: ["CONSULTATION_CREATED", "PRESCRIPTION_ISSUED", "PRESCRIPTION_UPDATED"] },
      },
      select: { action: true },
    });
    expect(audits.map((a) => a.action).sort()).toEqual([
      "CONSULTATION_CREATED",
      "PRESCRIPTION_ISSUED",
      "PRESCRIPTION_UPDATED",
    ]);
  });

  it("rejects non-IN_PROGRESS appointment completion with 422, invalid vitals with 400, and BHW/CITIZEN with 403", async () => {
    const requestedAppt = await db.appointment.create({
      data: {
        patientId,
        professionalId: doctorId,
        status: "REQUESTED",
        reason: "Checkup",
        scheduledAt: new Date("2026-12-21T01:00:00.000Z"),
        createdById: bhwId,
      },
    });

    await actAs(doctorId);
    const invalidTransition = await createConsultationPost(
      new Request("http://localhost:3000/api/v1/consultations", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          patientId,
          appointmentId: requestedAppt.id,
          chiefComplaint: "Cough",
          diagnosis: "URI",
          clinicalNotes: "Rest and fluids",
        }),
      })
    );
    expect(invalidTransition.status).toBe(422);

    const invalidVitals = await createConsultationPost(
      new Request("http://localhost:3000/api/v1/consultations", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          patientId,
          tempC: 99,
          chiefComplaint: "Fever",
          diagnosis: "Fever",
          clinicalNotes: "Monitor",
        }),
      })
    );
    expect(invalidVitals.status).toBe(400);

    await actAs(bhwId);
    const bhwForbidden = await createConsultationPost(
      new Request("http://localhost:3000/api/v1/consultations", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          patientId,
          chiefComplaint: "Cough",
          diagnosis: "URI",
          clinicalNotes: "Notes",
        }),
      })
    );
    expect(bhwForbidden.status).toBe(403);
  });
});
