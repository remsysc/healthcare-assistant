import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { GET as listSlotsGet, POST as createSlotPost } from "@/app/api/v1/slots/route";
import {
  DELETE as deleteSlotDelete,
  PATCH as updateSlotPatch,
} from "@/app/api/v1/slots/[id]/route";
import {
  GET as listAppointmentsGet,
  POST as createAppointmentPost,
} from "@/app/api/v1/appointments/route";
import { PATCH as transitionAppointmentPatch } from "@/app/api/v1/appointments/[id]/transition/route";
import { actAs, getFixturePasswordHash, resetDatabase } from "./harness";

describe("Availability Slots and Appointment Lifecycle integration", () => {
  let doctorId = "";
  let doctorBId = "";
  let bhwId = "";
  let citizenAId = "";
  let citizenBId = "";
  let patientAId = "";
  let patientBId = "";

  beforeAll(async () => {
    await db.$connect();
  });

  beforeEach(async () => {
    await resetDatabase();

    const passwordHash = await getFixturePasswordHash();
    const doctor = await db.user.create({
      data: {
        email: "doctor@test.local",
        passwordHash,
        fullName: "Dr. Jose Reyes",
        role: "PROFESSIONAL",
      },
    });
    const doctorB = await db.user.create({
      data: {
        email: "doctorb@test.local",
        passwordHash,
        fullName: "Dr. Ana Lim",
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
    doctorBId = doctorB.id;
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

    const patientB = await db.patientProfile.create({
      data: {
        userId: citizenB.id,
        patientCode: "BHC-2026-0002",
        fullName: "Pedro Santos",
        birthDate: new Date("1985-02-10T00:00:00.000Z"),
        sex: "MALE",
        createdById: bhw.id,
      },
    });
    patientBId = patientB.id;
  });

  afterAll(async () => {
    await db.$disconnect();
  });

  it("manages professional slots, bulk shift blocks, capacity updates, and past-slot filtering", async () => {
    await actAs(doctorId);
    const start = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const end = new Date(start.getTime() + 60 * 60 * 1000);

    const createdRes = await createSlotPost(
      new Request("http://localhost:3000/api/v1/slots", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          startTime: start.toISOString(),
          endTime: end.toISOString(),
          capacity: 5,
          label: "Morning Clinic",
          blockMinutes: 30,
          repeatDays: 2,
        }),
      })
    );
    expect(createdRes.status).toBe(201);
    const createdBody = (await createdRes.json()) as {
      slot: { id: string; capacity: number; remainingCapacity: number; label: string | null };
      slots: Array<{ id: string }>;
    };
    expect(createdBody.slots).toHaveLength(4);
    expect(createdBody.slot.capacity).toBe(5);
    expect(createdBody.slot.remainingCapacity).toBe(5);
    expect(createdBody.slot.label).toBe("Morning Clinic");

    const overlapRes = await createSlotPost(
      new Request("http://localhost:3000/api/v1/slots", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          startTime: new Date(start.getTime() + 15 * 60 * 1000).toISOString(),
          endTime: new Date(start.getTime() + 45 * 60 * 1000).toISOString(),
        }),
      })
    );
    expect(overlapRes.status).toBe(409);

    await db.availabilitySlot.create({
      data: {
        professionalId: doctorId,
        startTime: new Date("2020-01-01T01:00:00.000Z"),
        endTime: new Date("2020-01-01T02:00:00.000Z"),
      },
    });

    const listFutureRes = await listSlotsGet(
      new Request("http://localhost:3000/api/v1/slots")
    );
    expect(listFutureRes.status).toBe(200);
    const listFutureBody = (await listFutureRes.json()) as {
      slots: Array<{ id: string }>;
    };
    expect(listFutureBody.slots).toHaveLength(4);

    const listWithPastRes = await listSlotsGet(
      new Request("http://localhost:3000/api/v1/slots?includePast=true")
    );
    const listWithPastBody = (await listWithPastRes.json()) as {
      slots: Array<{ id: string }>;
    };
    expect(listWithPastBody.slots).toHaveLength(5);

    const patchRes = await updateSlotPatch(
      new Request(`http://localhost:3000/api/v1/slots/${createdBody.slot.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ capacity: 8, label: "Updated Morning Block" }),
      }),
      { params: Promise.resolve({ id: createdBody.slot.id }) }
    );
    expect(patchRes.status).toBe(200);
    const patchBody = (await patchRes.json()) as {
      slot: { capacity: number; label: string | null };
    };
    expect(patchBody.slot.capacity).toBe(8);
    expect(patchBody.slot.label).toBe("Updated Morning Block");

    await actAs(citizenAId);
    const citizenForbidden = await createSlotPost(
      new Request("http://localhost:3000/api/v1/slots", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          startTime: new Date(start.getTime() + 4 * 60 * 60 * 1000).toISOString(),
          endTime: new Date(start.getTime() + 5 * 60 * 60 * 1000).toISOString(),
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

  it("enforces multi-capacity session booking limits and releases capacity on cancel", async () => {
    const start = new Date(Date.now() + 48 * 60 * 60 * 1000);
    const slot = await db.availabilitySlot.create({
      data: {
        professionalId: doctorId,
        startTime: start,
        endTime: new Date(start.getTime() + 2 * 60 * 60 * 1000),
        capacity: 2,
        label: "Prenatal Session",
      },
    });

    await actAs(citizenAId);
    const first = await createAppointmentPost(
      new Request("http://localhost:3000/api/v1/appointments", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ slotId: slot.id, reason: "Checkup 1" }),
      })
    );
    expect(first.status).toBe(201);
    const firstBody = (await first.json()) as {
      appointment: { id: string; queueNumber: number };
    };
    expect(firstBody.appointment.queueNumber).toBe(1);

    await actAs(citizenBId);
    const second = await createAppointmentPost(
      new Request("http://localhost:3000/api/v1/appointments", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ slotId: slot.id, reason: "Checkup 2" }),
      })
    );
    expect(second.status).toBe(201);

    await actAs(bhwId);
    const third = await createAppointmentPost(
      new Request("http://localhost:3000/api/v1/appointments", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          patientId: patientAId,
          slotId: slot.id,
          reason: "Over-capacity booking",
        }),
      })
    );
    expect(third.status).toBe(409);

    await actAs(doctorId);
    const shrinkFail = await updateSlotPatch(
      new Request(`http://localhost:3000/api/v1/slots/${slot.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ capacity: 1 }),
      }),
      { params: Promise.resolve({ id: slot.id }) }
    );
    expect(shrinkFail.status).toBe(409);

    await actAs(citizenAId);
    const cancelRes = await transitionAppointmentPatch(
      new Request(
        `http://localhost:3000/api/v1/appointments/${firstBody.appointment.id}/transition`,
        {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ status: "CANCELLED" }),
        }
      ),
      { params: Promise.resolve({ id: firstBody.appointment.id }) }
    );
    expect(cancelRes.status).toBe(200);

    const updatedSlot = await db.availabilitySlot.findUniqueOrThrow({
      where: { id: slot.id },
      select: { bookedCount: true, isBooked: true },
    });
    expect(updatedSlot.bookedCount).toBe(1);
    expect(updatedSlot.isBooked).toBe(false);
  });

  it("supports slot-optional walk-ins, priority queue ordering, cross-doctor reschedule, and flexible transitions", async () => {
    const future = new Date(Date.now() + 72 * 60 * 60 * 1000);
    const docASlot = await db.availabilitySlot.create({
      data: {
        professionalId: doctorId,
        startTime: future,
        endTime: new Date(future.getTime() + 60 * 60 * 1000),
        capacity: 5,
      },
    });
    const docBSlot = await db.availabilitySlot.create({
      data: {
        professionalId: doctorBId,
        startTime: new Date(future.getTime() + 2 * 60 * 60 * 1000),
        endTime: new Date(future.getTime() + 3 * 60 * 60 * 1000),
        capacity: 5,
      },
    });

    await actAs(bhwId);
    const normalRes = await createAppointmentPost(
      new Request("http://localhost:3000/api/v1/appointments", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          patientId: patientAId,
          slotId: docASlot.id,
          reason: "Routine BP check",
          priority: "NORMAL",
        }),
      })
    );
    expect(normalRes.status).toBe(201);
    const normalAppt = (
      (await normalRes.json()) as { appointment: { id: string } }
    ).appointment;

    const urgentWalkInRes = await createAppointmentPost(
      new Request("http://localhost:3000/api/v1/appointments", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          patientId: patientBId,
          professionalId: doctorId,
          scheduledAt: future.toISOString(),
          reason: "High fever walk-in",
          priority: "URGENT",
          isWalkIn: true,
        }),
      })
    );
    expect(urgentWalkInRes.status).toBe(201);
    const urgentAppt = (
      (await urgentWalkInRes.json()) as {
        appointment: { id: string; isWalkIn: boolean; arrivedAt: string | null };
      }
    ).appointment;
    expect(urgentAppt.isWalkIn).toBe(true);
    expect(urgentAppt.arrivedAt).not.toBeNull();

    await actAs(doctorId);
    const queueRes = await listAppointmentsGet(
      new Request("http://localhost:3000/api/v1/appointments?scope=queue&mine=true")
    );
    expect(queueRes.status).toBe(200);
    const queueBody = (await queueRes.json()) as {
      appointments: Array<{ id: string; priority: string }>;
    };
    expect(queueBody.appointments.map((a) => a.id)).toEqual([
      urgentAppt.id,
      normalAppt.id,
    ]);

    const startRes = await transitionAppointmentPatch(
      new Request(
        `http://localhost:3000/api/v1/appointments/${urgentAppt.id}/transition`,
        {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ status: "IN_PROGRESS" }),
        }
      ),
      { params: Promise.resolve({ id: urgentAppt.id }) }
    );
    expect(startRes.status).toBe(200);

    const revertRes = await transitionAppointmentPatch(
      new Request(
        `http://localhost:3000/api/v1/appointments/${urgentAppt.id}/transition`,
        {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ status: "CONFIRMED" }),
        }
      ),
      { params: Promise.resolve({ id: urgentAppt.id }) }
    );
    expect(revertRes.status).toBe(200);

    const noShowRes = await transitionAppointmentPatch(
      new Request(
        `http://localhost:3000/api/v1/appointments/${normalAppt.id}/transition`,
        {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ status: "NO_SHOW" }),
        }
      ),
      { params: Promise.resolve({ id: normalAppt.id }) }
    );
    expect(noShowRes.status).toBe(200);

    const reinstateAndMoveRes = await transitionAppointmentPatch(
      new Request(
        `http://localhost:3000/api/v1/appointments/${normalAppt.id}/transition`,
        {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            status: "RESCHEDULED",
            newSlotId: docBSlot.id,
            priority: "PRIORITY",
            checkIn: true,
          }),
        }
      ),
      { params: Promise.resolve({ id: normalAppt.id }) }
    );
    expect(reinstateAndMoveRes.status).toBe(200);
    const movedBody = (await reinstateAndMoveRes.json()) as {
      appointment: {
        professionalId: string;
        slotId: string | null;
        priority: string;
        arrivedAt: string | null;
      };
    };
    expect(movedBody.appointment.professionalId).toBe(doctorBId);
    expect(movedBody.appointment.slotId).toBe(docBSlot.id);
    expect(movedBody.appointment.priority).toBe("PRIORITY");
    expect(movedBody.appointment.arrivedAt).not.toBeNull();

    const notificationCount = await db.notification.count({
      where: { userId: citizenAId, type: "APPOINTMENT_UPDATE" },
    });
    expect(notificationCount).toBe(1);
  });

  it("keeps sequential queue numbers across 08:00 AM Manila (00:00 UTC) and prevents double slot release on concurrent cancel", async () => {
    await actAs(bhwId);

    const earlyRes = await createAppointmentPost(
      new Request("http://localhost:3000/api/v1/appointments", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          patientId: patientAId,
          professionalId: doctorId,
          scheduledAt: "2026-12-09T23:30:00.000Z",
          isWalkIn: true,
          reason: "Early Manila clinic check-in",
        }),
      })
    );
    expect(earlyRes.status).toBe(201);
    const earlyBody = (await earlyRes.json()) as {
      appointment: { queueNumber: number };
    };
    expect(earlyBody.appointment.queueNumber).toBe(1);

    const laterRes = await createAppointmentPost(
      new Request("http://localhost:3000/api/v1/appointments", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          patientId: patientBId,
          professionalId: doctorId,
          scheduledAt: "2026-12-10T00:30:00.000Z",
          isWalkIn: true,
          reason: "After 8AM Manila clinic check-in",
        }),
      })
    );
    expect(laterRes.status).toBe(201);
    const laterBody = (await laterRes.json()) as {
      appointment: { queueNumber: number };
    };
    expect(laterBody.appointment.queueNumber).toBe(2);

    await actAs(doctorId);
    const slotRes = await createSlotPost(
      new Request("http://localhost:3000/api/v1/slots", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          startTime: "2027-02-01T01:00:00.000Z",
          endTime: "2027-02-01T02:00:00.000Z",
          capacity: 1,
        }),
      })
    );
    expect(slotRes.status).toBe(201);
    const { slot } = (await slotRes.json()) as { slot: { id: string } };

    await actAs(citizenAId);
    const bookRes = await createAppointmentPost(
      new Request("http://localhost:3000/api/v1/appointments", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          slotId: slot.id,
          reason: "Concurrent cancel race check",
        }),
      })
    );
    expect(bookRes.status).toBe(201);
    const { appointment } = (await bookRes.json()) as {
      appointment: { id: string };
    };

    const [firstCancel, secondCancel] = await Promise.all([
      transitionAppointmentPatch(
        new Request(
          `http://localhost:3000/api/v1/appointments/${appointment.id}/transition`,
          {
            method: "PATCH",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ status: "CANCELLED" }),
          }
        ),
        { params: Promise.resolve({ id: appointment.id }) }
      ),
      transitionAppointmentPatch(
        new Request(
          `http://localhost:3000/api/v1/appointments/${appointment.id}/transition`,
          {
            method: "PATCH",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ status: "CANCELLED" }),
          }
        ),
        { params: Promise.resolve({ id: appointment.id }) }
      ),
    ]);

    const statuses = [firstCancel.status, secondCancel.status].sort((a, b) => a - b);
    expect(statuses).toEqual([200, 422]);

    const slotAfter = await db.availabilitySlot.findUniqueOrThrow({
      where: { id: slot.id },
      select: { bookedCount: true, isBooked: true },
    });
    expect(slotAfter.bookedCount).toBe(0);
    expect(slotAfter.isBooked).toBe(false);
  });
});
