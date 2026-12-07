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
import { GET as listSlotsGet, POST as createSlotPost } from "@/app/api/v1/slots/route";
import { DELETE as deleteSlotDelete } from "@/app/api/v1/slots/[id]/route";
import {
  GET as listAppointmentsGet,
  POST as createAppointmentPost,
} from "@/app/api/v1/appointments/route";
import { PATCH as transitionAppointmentPatch } from "@/app/api/v1/appointments/[id]/transition/route";

describe("Availability Slots and Appointment Lifecycle integration", () => {
  let doctorId = "";
  let bhwId = "";
  let citizenAId = "";
  let citizenBId = "";
  let patientAId = "";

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

    doctorId = doctor.id;
    bhwId = bhw.id;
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

    await db.patientProfile.create({
      data: {
        userId: citizenB.id,
        patientCode: "BHC-2026-0002",
        fullName: "Pedro Santos",
        birthDate: new Date("1985-02-10T00:00:00.000Z"),
        sex: "MALE",
        createdById: bhw.id,
      },
    });
  });

  afterAll(async () => {
    await db.$disconnect();
  });

  it("manages professional slots and rejects overlapping or citizen-created slots", async () => {
    await actAs(doctorId);
    const start = new Date("2026-12-20T01:00:00.000Z");
    const end = new Date("2026-12-20T01:30:00.000Z");

    const createdRes = await createSlotPost(
      new Request("http://localhost:3000/api/v1/slots", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ startTime: start.toISOString(), endTime: end.toISOString() }),
      })
    );
    expect(createdRes.status).toBe(201);
    const createdBody = (await createdRes.json()) as { slot: { id: string } };

    const overlapRes = await createSlotPost(
      new Request("http://localhost:3000/api/v1/slots", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          startTime: "2026-12-20T01:15:00.000Z",
          endTime: "2026-12-20T01:45:00.000Z",
        }),
      })
    );
    expect(overlapRes.status).toBe(409);

    const listRes = await listSlotsGet(
      new Request("http://localhost:3000/api/v1/slots")
    );
    expect(listRes.status).toBe(200);
    const listBody = (await listRes.json()) as { slots: Array<{ id: string }> };
    expect(listBody.slots).toHaveLength(1);

    await actAs(citizenAId);
    const citizenForbidden = await createSlotPost(
      new Request("http://localhost:3000/api/v1/slots", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          startTime: "2026-12-20T02:00:00.000Z",
          endTime: "2026-12-20T02:30:00.000Z",
        }),
      })
    );
    expect(citizenForbidden.status).toBe(403);

    await actAs(doctorId);
    const delRes = await deleteSlotDelete(
      new Request(`http://localhost:3000/api/v1/slots/${createdBody.slot.id}`, {
        method: "DELETE",
      }),
      { params: Promise.resolve({ id: createdBody.slot.id }) }
    );
    expect(delRes.status).toBe(200);
  });

  it("prevents concurrent double-booking of the same availability slot with 409", async () => {
    const slot = await db.availabilitySlot.create({
      data: {
        professionalId: doctorId,
        startTime: new Date("2026-12-21T02:00:00.000Z"),
        endTime: new Date("2026-12-21T02:30:00.000Z"),
      },
    });

    await actAs(citizenAId);
    const first = await createAppointmentPost(
      new Request("http://localhost:3000/api/v1/appointments", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ slotId: slot.id, reason: "Checkup" }),
      })
    );
    expect(first.status).toBe(201);

    await actAs(citizenBId);
    const second = await createAppointmentPost(
      new Request("http://localhost:3000/api/v1/appointments", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ slotId: slot.id, reason: "Follow-up" }),
      })
    );
    expect(second.status).toBe(409);
  });

  it("enforces appointment state transitions, releases slots on cancel, and creates notifications", async () => {
    const slot = await db.availabilitySlot.create({
      data: {
        professionalId: doctorId,
        startTime: new Date("2026-12-22T03:00:00.000Z"),
        endTime: new Date("2026-12-22T03:30:00.000Z"),
      },
    });

    await actAs(bhwId);
    const bookRes = await createAppointmentPost(
      new Request("http://localhost:3000/api/v1/appointments", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          patientId: patientAId,
          slotId: slot.id,
          reason: "Blood pressure monitoring",
        }),
      })
    );
    expect(bookRes.status).toBe(201);
    const { appointment } = (await bookRes.json()) as {
      appointment: { id: string };
    };

    await actAs(doctorId);
    const invalidComplete = await transitionAppointmentPatch(
      new Request(
        `http://localhost:3000/api/v1/appointments/${appointment.id}/transition`,
        {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ status: "COMPLETED" }),
        }
      ),
      { params: Promise.resolve({ id: appointment.id }) }
    );
    expect(invalidComplete.status).toBe(422);

    const confirmRes = await transitionAppointmentPatch(
      new Request(
        `http://localhost:3000/api/v1/appointments/${appointment.id}/transition`,
        {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ status: "CONFIRMED" }),
        }
      ),
      { params: Promise.resolve({ id: appointment.id }) }
    );
    expect(confirmRes.status).toBe(200);

    const notificationCount = await db.notification.count({
      where: { userId: citizenAId, type: "APPOINTMENT_UPDATE" },
    });
    expect(notificationCount).toBe(1);

    await actAs(citizenAId);
    const listOwn = await listAppointmentsGet(
      new Request("http://localhost:3000/api/v1/appointments")
    );
    expect(listOwn.status).toBe(200);

    const cancelRes = await transitionAppointmentPatch(
      new Request(
        `http://localhost:3000/api/v1/appointments/${appointment.id}/transition`,
        {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ status: "CANCELLED" }),
        }
      ),
      { params: Promise.resolve({ id: appointment.id }) }
    );
    expect(cancelRes.status).toBe(200);

    const releasedSlot = await db.availabilitySlot.findUniqueOrThrow({
      where: { id: slot.id },
      select: { isBooked: true },
    });
    expect(releasedSlot.isBooked).toBe(false);

    await actAs(doctorId);
    const invalidAfterCancel = await transitionAppointmentPatch(
      new Request(
        `http://localhost:3000/api/v1/appointments/${appointment.id}/transition`,
        {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ status: "IN_PROGRESS" }),
        }
      ),
      { params: Promise.resolve({ id: appointment.id }) }
    );
    expect(invalidAfterCancel.status).toBe(422);
  });
});
