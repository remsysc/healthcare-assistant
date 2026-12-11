import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import {
  actAs,
  clearSession,
  getFixturePasswordHash,
  resetDatabase,
} from "./harness";
import { GET as patientsGet, POST as patientsPost } from "@/app/api/v1/patients/route";
import { GET as referralsGet, POST as referralsPost } from "@/app/api/v1/referrals/route";
import { GET as slotsGet, POST as slotsPost } from "@/app/api/v1/slots/route";
import { GET as appointmentsGet, POST as appointmentsPost } from "@/app/api/v1/appointments/route";
import { GET as consultationsGet, POST as consultationsPost } from "@/app/api/v1/consultations/route";
import { GET as prescriptionsGet } from "@/app/api/v1/prescriptions/route";
import { GET as scheduleGet } from "@/app/api/v1/medications/schedule/route";
import { POST as resourcesPost } from "@/app/api/v1/resources/route";
import { GET as stockGet, POST as stockPost } from "@/app/api/v1/stock/route";
import {
  GET as advisoriesGet,
  POST as advisoriesPost,
} from "@/app/api/v1/advisories/route";
import { GET as adminUsersGet } from "@/app/api/v1/admin/users/route";
import { GET as adminAuditGet } from "@/app/api/v1/admin/audit-logs/route";
import { GET as adminHealthGet } from "@/app/api/v1/admin/health/route";

describe("P0 RBAC matrix across all route handlers", () => {
  let adminId = "";
  let bhwId = "";
  let doctorId = "";
  let citizenId = "";

  beforeAll(async () => {
    await db.$connect();
  });

  beforeEach(async () => {
    await resetDatabase();

    const passwordHash = await getFixturePasswordHash();
    const [admin, bhw, doctor, citizen] = await Promise.all([
      db.user.create({
        data: {
          email: "admin@matrix.local",
          passwordHash,
          fullName: "Admin",
          role: "ADMIN",
        },
      }),
      db.user.create({
        data: {
          email: "bhw@matrix.local",
          passwordHash,
          fullName: "BHW",
          role: "BHW",
        },
      }),
      db.user.create({
        data: {
          email: "doc@matrix.local",
          passwordHash,
          fullName: "Doctor",
          role: "PROFESSIONAL",
        },
      }),
      db.user.create({
        data: {
          email: "cit@matrix.local",
          passwordHash,
          fullName: "Citizen",
          role: "CITIZEN",
        },
      }),
    ]);

    adminId = admin.id;
    bhwId = bhw.id;
    doctorId = doctor.id;
    citizenId = citizen.id;
  });

  afterAll(async () => {
    await db.$disconnect();
  });

  it("rejects unauthenticated callers with 401 across all P0 routes", async () => {
    clearSession();
    const responses = await Promise.all([
      patientsGet(new Request("http://localhost:3000/api/v1/patients?q=test")),
      referralsGet(new Request("http://localhost:3000/api/v1/referrals")),
      slotsGet(new Request("http://localhost:3000/api/v1/slots")),
      appointmentsGet(new Request("http://localhost:3000/api/v1/appointments")),
      prescriptionsGet(new Request("http://localhost:3000/api/v1/prescriptions")),
      scheduleGet(new Request("http://localhost:3000/api/v1/medications/schedule")),
      stockGet(new Request("http://localhost:3000/api/v1/stock?includeUnpublished=true")),
      advisoriesGet(new Request("http://localhost:3000/api/v1/advisories?includeUnpublished=true")),
      stockPost(
        new Request("http://localhost:3000/api/v1/stock", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            category: "MEDICINE",
            name: "Paracetamol",
            description: "Pain relief",
          }),
        })
      ),
      advisoriesPost(
        new Request("http://localhost:3000/api/v1/advisories", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            category: "PUBLIC_HEALTH",
            title: "Clinic Notice",
            body: "Updated hours for the barangay health station.",
          }),
        })
      ),
      adminUsersGet(new Request("http://localhost:3000/api/v1/admin/users")),
      adminAuditGet(new Request("http://localhost:3000/api/v1/admin/audit-logs")),
      adminHealthGet(),
    ]);

    for (const res of responses) {
      expect(res.status).toBe(401);
    }
  });

  it("enforces strict cross-role 403 boundaries", async () => {
    await actAs(citizenId);
    expect(
      (
        await patientsPost(
          new Request("http://localhost:3000/api/v1/patients", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
              fullName: "Walk In",
              birthDate: "1990-01-01",
              sex: "MALE",
            }),
          })
        )
      ).status
    ).toBe(403);
    expect(
      (
        await referralsPost(
          new Request("http://localhost:3000/api/v1/referrals", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
              patientId: "00000000-0000-0000-0000-000000000001",
              reason: "Test",
              targetFacility: "Hospital",
            }),
          })
        )
      ).status
    ).toBe(403);
    expect(
      (
        await consultationsPost(
          new Request("http://localhost:3000/api/v1/consultations", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
              patientId: "00000000-0000-0000-0000-000000000001",
              chiefComplaint: "Fever",
              diagnosis: "Fever",
              clinicalNotes: "Rest",
            }),
          })
        )
      ).status
    ).toBe(403);
    expect(
      (await adminUsersGet(new Request("http://localhost:3000/api/v1/admin/users")))
        .status
    ).toBe(403);

    await actAs(adminId);
    expect(
      (
        await prescriptionsGet(
          new Request("http://localhost:3000/api/v1/prescriptions")
        )
      ).status
    ).toBe(403);
    expect(
      (
        await scheduleGet(
          new Request("http://localhost:3000/api/v1/medications/schedule")
        )
      ).status
    ).toBe(403);
    expect(
      (
        await appointmentsPost(
          new Request("http://localhost:3000/api/v1/appointments", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
              patientId: "00000000-0000-0000-0000-000000000001",
              professionalId: doctorId,
              scheduledAt: "2026-12-20T01:00:00.000Z",
              reason: "Check",
            }),
          })
        )
      ).status
    ).toBe(403);

    await actAs(bhwId);
    expect(
      (
        await slotsPost(
          new Request("http://localhost:3000/api/v1/slots", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
              startTime: "2026-12-20T01:00:00.000Z",
              endTime: "2026-12-20T01:30:00.000Z",
            }),
          })
        )
      ).status
    ).toBe(403);
    expect(
      (
        await resourcesPost(
          new Request("http://localhost:3000/api/v1/resources", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
              category: "GENERAL",
              title: "Test Guide",
              summary: "Summary",
              stepsJson: [{ step: 1, title: "One", detail: "Detail" }],
            }),
          })
        )
      ).status
    ).toBe(403);
  });

  it("rejects unlinked citizens passing a foreign patientId with 403 across all patient-scoped GET endpoints", async () => {
    const foreignPatient = await db.patientProfile.create({
      data: {
        patientCode: "BHC-2026-9999",
        fullName: "Foreign Patient",
        birthDate: new Date("1980-01-01T00:00:00.000Z"),
        sex: "FEMALE",
        createdById: bhwId,
      },
    });

    await actAs(citizenId);
    const pid = foreignPatient.id;
    const responses = await Promise.all([
      referralsGet(new Request(`http://localhost:3000/api/v1/referrals?patientId=${pid}`)),
      appointmentsGet(new Request(`http://localhost:3000/api/v1/appointments?patientId=${pid}`)),
      consultationsGet(new Request(`http://localhost:3000/api/v1/consultations?patientId=${pid}`)),
      prescriptionsGet(new Request(`http://localhost:3000/api/v1/prescriptions?patientId=${pid}`)),
      scheduleGet(new Request(`http://localhost:3000/api/v1/medications/schedule?patientId=${pid}`)),
    ]);

    for (const res of responses) {
      expect(res.status).toBe(403);
    }
  });

  it("enforces Clinic Board stock and advisory RBAC for CITIZEN, PROFESSIONAL, BHW, ADMIN, and DEACTIVATED actors", async () => {
    const deactivatedBhw = await db.user.create({
      data: {
        email: "bhw-deactivated@matrix.local",
        passwordHash: await getFixturePasswordHash(),
        fullName: "Deactivated BHW",
        role: "BHW",
        status: "DEACTIVATED",
      },
      select: { id: true },
    });

    for (const deniedId of [citizenId, doctorId]) {
      await actAs(deniedId);
      expect(
        (
          await stockGet(
            new Request("http://localhost:3000/api/v1/stock?includeUnpublished=true")
          )
        ).status
      ).toBe(403);
      expect(
        (
          await advisoriesGet(
            new Request(
              "http://localhost:3000/api/v1/advisories?includeUnpublished=true"
            )
          )
        ).status
      ).toBe(403);
      expect(
        (
          await stockPost(
            new Request("http://localhost:3000/api/v1/stock", {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({
                category: "MEDICINE",
                name: "Denied Stock",
                description: "Should not be created",
              }),
            })
          )
        ).status
      ).toBe(403);
      expect(
        (
          await advisoriesPost(
            new Request("http://localhost:3000/api/v1/advisories", {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({
                category: "PUBLIC_HEALTH",
                title: "Denied Advisory",
                body: "Should not be created by unauthorized actor",
              }),
            })
          )
        ).status
      ).toBe(403);
    }

    await actAs(deactivatedBhw.id);
    expect(
      (
        await stockPost(
          new Request("http://localhost:3000/api/v1/stock", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
              category: "MEDICINE",
              name: "Denied Stock",
              description: "Should not be created by deactivated account",
            }),
          })
        )
      ).status
    ).toBe(401);

    await actAs(bhwId);
    expect(
      (
        await stockPost(
          new Request("http://localhost:3000/api/v1/stock", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
              category: "MEDICINE",
              name: "Losartan 50mg",
              description: "Maintenance hypertension stock",
            }),
          })
        )
      ).status
    ).toBe(201);

    await actAs(adminId);
    expect(
      (
        await advisoriesPost(
          new Request("http://localhost:3000/api/v1/advisories", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
              category: "CLINIC_SCHEDULE",
              title: "Extended Morning Clinic",
              body: "Clinic opens at 8:00 AM Monday through Saturday.",
            }),
          })
        )
      ).status
    ).toBe(201);
  });
});
