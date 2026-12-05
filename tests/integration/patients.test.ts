import { UserRole, UserStatus } from "@prisma/client";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ??
  "postgresql://postgres:postgres@localhost:5432/healthcare_assistant_test?host=/tmp&schema=public";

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

import { GET as meGet } from "@/app/api/v1/auth/me/route";
import { POST as claimCodePost } from "@/app/api/v1/patients/[id]/claim-code/route";
import {
  GET as patientGet,
  PATCH as patientPatch,
} from "@/app/api/v1/patients/[id]/route";
import { POST as claimPost } from "@/app/api/v1/patients/claim/route";
import { POST as patientsPost } from "@/app/api/v1/patients/route";
import { db } from "@/lib/db";
import { hashPassword } from "@/modules/auth/password";
import { createSession, SESSION_COOKIE_NAME } from "@/modules/auth/session";

async function seedUserWithSession(input: {
  email: string;
  fullName: string;
  role: UserRole;
}) {
  const passwordHash = await hashPassword("StrongPassword123!");
  const user = await db.user.create({
    data: {
      email: input.email,
      passwordHash,
      fullName: input.fullName,
      role: input.role,
      status: UserStatus.ACTIVE,
    },
  });
  const session = await createSession(db, user.id);
  return { user, token: session.rawToken };
}

function asActor(token: string | null) {
  cookieJar.clear();
  if (token) {
    cookieJar.set(SESSION_COOKIE_NAME, token);
  }
}

describe("Patients & Walk-in Claim API integration against PostgreSQL", () => {
  beforeAll(async () => {
    await db.$connect();
  });

  beforeEach(async () => {
    cookieJar.clear();
    await db.$executeRawUnsafe(
      'TRUNCATE TABLE "AuditLog", "Session", "Referral", "PrescriptionItem", "Prescription", "Consultation", "Appointment", "PatientProfile", "User" RESTART IDENTITY CASCADE'
    );
  });

  afterAll(async () => {
    await db.$disconnect();
  });

  it("enforces BHW-only walk-in registration, omits claimCodeHash, and writes audit events", async () => {
    const bhw = await seedUserWithSession({
      email: "bhw@test.local",
      fullName: "Maria BHW",
      role: UserRole.BHW,
    });
    const citizen = await seedUserWithSession({
      email: "cit@test.local",
      fullName: "Juan Citizen",
      role: UserRole.CITIZEN,
    });
    const prof = await seedUserWithSession({
      email: "doc@test.local",
      fullName: "Dr. Reyes",
      role: UserRole.PROFESSIONAL,
    });
    const admin = await seedUserWithSession({
      email: "admin@test.local",
      fullName: "Admin User",
      role: UserRole.ADMIN,
    });

    const payload = JSON.stringify({
      fullName: "Rosa Mendoza",
      birthDate: "1958-08-21",
      sex: "FEMALE",
      bloodType: "A+",
      phone: "+639171112222",
      allergies: ["Aspirin"],
      chronicConditions: ["Hypertension"],
    });

    asActor(null);
    const unauth = await patientsPost(
      new Request("http://localhost:3000/api/v1/patients", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: payload,
      })
    );
    expect(unauth.status).toBe(401);

    for (const denied of [citizen.token, prof.token, admin.token]) {
      asActor(denied);
      const res = await patientsPost(
        new Request("http://localhost:3000/api/v1/patients", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: payload,
        })
      );
      expect(res.status).toBe(403);
    }

    asActor(bhw.token);
    const createdRes = await patientsPost(
      new Request("http://localhost:3000/api/v1/patients", {
        method: "POST",
        headers: { "content-type": "application/json", "x-forwarded-for": "127.0.0.5" },
        body: payload,
      })
    );
    expect(createdRes.status).toBe(201);

    const createdJson = (await createdRes.json()) as {
      patient: Record<string, unknown>;
      claimCode: string;
      claimCodeExpiresAt: string;
    };

    expect(createdJson.patient.patientCode).toMatch(/^BHC-\d{4}-0001$/);
    expect(createdJson.patient.userId).toBeNull();
    expect(createdJson.patient).not.toHaveProperty("claimCodeHash");
    expect(createdJson.claimCode).toMatch(/^[A-Z0-9]{8}$/);
    expect(new Date(createdJson.claimCodeExpiresAt).getTime()).toBeGreaterThan(
      Date.now()
    );

    const stored = await db.patientProfile.findUniqueOrThrow({
      where: { id: String(createdJson.patient.id) },
    });
    expect(stored.claimCodeHash).toMatch(/^\$argon2id\$/);

    const audits = await db.auditLog.findMany({
      orderBy: { createdAt: "asc" },
      select: { action: true, resourceId: true },
    });
    expect(audits.map((a) => a.action)).toEqual([
      "PATIENT_CREATED",
      "CLAIM_CODE_ISSUED",
    ]);
  });

  it("enforces role and field-level RBAC on patient detail read and profile updates", async () => {
    const bhw = await seedUserWithSession({
      email: "bhw2@test.local",
      fullName: "BHW Two",
      role: UserRole.BHW,
    });
    const prof = await seedUserWithSession({
      email: "prof2@test.local",
      fullName: "Prof Two",
      role: UserRole.PROFESSIONAL,
    });
    const admin = await seedUserWithSession({
      email: "admin2@test.local",
      fullName: "Admin Two",
      role: UserRole.ADMIN,
    });
    const owner = await seedUserWithSession({
      email: "owner@test.local",
      fullName: "Owner Citizen",
      role: UserRole.CITIZEN,
    });
    const otherCitizen = await seedUserWithSession({
      email: "other@test.local",
      fullName: "Other Citizen",
      role: UserRole.CITIZEN,
    });

    const ownProfile = await db.patientProfile.create({
      data: {
        userId: owner.user.id,
        patientCode: "BHC-2026-0001",
        fullName: owner.user.fullName,
        birthDate: new Date("1985-02-10T00:00:00.000Z"),
        sex: "MALE",
        bloodType: "O+",
        allergies: ["Penicillin"],
        createdById: bhw.user.id,
      },
    });

    const walkInProfile = await db.patientProfile.create({
      data: {
        userId: null,
        patientCode: "BHC-2026-0002",
        fullName: "Walk In Patient",
        birthDate: new Date("1970-01-01T00:00:00.000Z"),
        sex: "FEMALE",
        createdById: bhw.user.id,
      },
    });

    asActor(owner.token);
    const ownerRead = await patientGet(
      new Request(`http://localhost:3000/api/v1/patients/${ownProfile.id}`),
      { params: Promise.resolve({ id: ownProfile.id }) }
    );
    expect(ownerRead.status).toBe(200);
    const ownerReadJson = (await ownerRead.json()) as {
      patient: Record<string, unknown>;
      consultations: unknown[];
      prescriptions: unknown[];
      referrals: unknown[];
    };
    expect(ownerReadJson.patient.patientCode).toBe("BHC-2026-0001");
    expect(ownerReadJson.patient).not.toHaveProperty("claimCodeHash");
    expect(ownerReadJson.consultations).toEqual([]);

    const ownerReadWalkin = await patientGet(
      new Request(`http://localhost:3000/api/v1/patients/${walkInProfile.id}`),
      { params: Promise.resolve({ id: walkInProfile.id }) }
    );
    expect(ownerReadWalkin.status).toBe(403);

    asActor(otherCitizen.token);
    const crossCitizenRead = await patientGet(
      new Request(`http://localhost:3000/api/v1/patients/${ownProfile.id}`),
      { params: Promise.resolve({ id: ownProfile.id }) }
    );
    expect(crossCitizenRead.status).toBe(403);

    asActor(admin.token);
    const adminRead = await patientGet(
      new Request(`http://localhost:3000/api/v1/patients/${ownProfile.id}`),
      { params: Promise.resolve({ id: ownProfile.id }) }
    );
    expect(adminRead.status).toBe(403);

    asActor(prof.token);
    const profRead = await patientGet(
      new Request(`http://localhost:3000/api/v1/patients/${ownProfile.id}`),
      { params: Promise.resolve({ id: ownProfile.id }) }
    );
    expect(profRead.status).toBe(200);

    const missingRead = await patientGet(
      new Request("http://localhost:3000/api/v1/patients/nonexistent-id"),
      { params: Promise.resolve({ id: "nonexistent-id" }) }
    );
    expect(missingRead.status).toBe(404);

    asActor(owner.token);
    const ownerContactPatch = await patientPatch(
      new Request(`http://localhost:3000/api/v1/patients/${ownProfile.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          phone: "+639181234567",
          emergencyContactName: "Pedro",
        }),
      }),
      { params: Promise.resolve({ id: ownProfile.id }) }
    );
    expect(ownerContactPatch.status).toBe(200);

    const ownerClinicalPatch = await patientPatch(
      new Request(`http://localhost:3000/api/v1/patients/${ownProfile.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ allergies: ["None"] }),
      }),
      { params: Promise.resolve({ id: ownProfile.id }) }
    );
    expect(ownerClinicalPatch.status).toBe(403);

    asActor(bhw.token);
    const bhwClinicalPatch = await patientPatch(
      new Request(`http://localhost:3000/api/v1/patients/${ownProfile.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          bloodType: "AB+",
          allergies: ["Penicillin", "Ibuprofen"],
        }),
      }),
      { params: Promise.resolve({ id: ownProfile.id }) }
    );
    expect(bhwClinicalPatch.status).toBe(200);
    const updatedJson = (await bhwClinicalPatch.json()) as {
      patient: { bloodType: string; allergies: string[] };
    };
    expect(updatedJson.patient.bloodType).toBe("AB+");
    expect(updatedJson.patient.allergies).toEqual(["Penicillin", "Ibuprofen"]);

    const emptyPatch = await patientPatch(
      new Request(`http://localhost:3000/api/v1/patients/${ownProfile.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({}),
      }),
      { params: Promise.resolve({ id: ownProfile.id }) }
    );
    expect(emptyPatch.status).toBe(400);
  });

  it("regenerates claim codes, rejects invalid/expired/unauthorized claims, and binds transactionally", async () => {
    const bhw = await seedUserWithSession({
      email: "bhw3@test.local",
      fullName: "BHW Three",
      role: UserRole.BHW,
    });
    const prof = await seedUserWithSession({
      email: "prof3@test.local",
      fullName: "Prof Three",
      role: UserRole.PROFESSIONAL,
    });
    const claimer = await seedUserWithSession({
      email: "claimer@test.local",
      fullName: "Claimer Citizen",
      role: UserRole.CITIZEN,
    });
    const alreadyLinkedCitizen = await seedUserWithSession({
      email: "linked@test.local",
      fullName: "Linked Citizen",
      role: UserRole.CITIZEN,
    });

    await db.patientProfile.create({
      data: {
        userId: alreadyLinkedCitizen.user.id,
        patientCode: "BHC-2026-0001",
        fullName: "Linked Citizen",
        birthDate: new Date("1990-01-01T00:00:00.000Z"),
        sex: "MALE",
        createdById: bhw.user.id,
      },
    });

    asActor(bhw.token);
    const walkInRes = await patientsPost(
      new Request("http://localhost:3000/api/v1/patients", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          fullName: "Claimer Citizen",
          birthDate: "1964-11-02",
          sex: "FEMALE",
        }),
      })
    );
    expect(walkInRes.status).toBe(201);
    const walkIn = (await walkInRes.json()) as {
      patient: { id: string; patientCode: string };
      claimCode: string;
    };

    asActor(prof.token);
    const profReissue = await claimCodePost(
      new Request(`http://localhost:3000/api/v1/patients/${walkIn.patient.id}/claim-code`, {
        method: "POST",
      }),
      { params: Promise.resolve({ id: walkIn.patient.id }) }
    );
    expect(profReissue.status).toBe(403);

    asActor(bhw.token);
    const reissueRes = await claimCodePost(
      new Request(`http://localhost:3000/api/v1/patients/${walkIn.patient.id}/claim-code`, {
        method: "POST",
      }),
      { params: Promise.resolve({ id: walkIn.patient.id }) }
    );
    expect(reissueRes.status).toBe(200);
    const reissued = (await reissueRes.json()) as { claimCode: string };
    expect(reissued.claimCode).toMatch(/^[A-Z0-9]{8}$/);

    const bhwClaimAttempt = await claimPost(
      new Request("http://localhost:3000/api/v1/patients/claim", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          patientCode: walkIn.patient.patientCode,
          claimCode: reissued.claimCode,
        }),
      })
    );
    expect(bhwClaimAttempt.status).toBe(403);

    asActor(alreadyLinkedCitizen.token);
    const linkedClaimAttempt = await claimPost(
      new Request("http://localhost:3000/api/v1/patients/claim", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          patientCode: walkIn.patient.patientCode,
          claimCode: reissued.claimCode,
        }),
      })
    );
    expect(linkedClaimAttempt.status).toBe(409);

    asActor(claimer.token);
    const oldCodeAttempt = await claimPost(
      new Request("http://localhost:3000/api/v1/patients/claim", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          patientCode: walkIn.patient.patientCode,
          claimCode: walkIn.claimCode,
        }),
      })
    );
    expect(oldCodeAttempt.status).toBe(400);

    await db.patientProfile.update({
      where: { id: walkIn.patient.id },
      data: { claimCodeExpiresAt: new Date(Date.now() - 60_000) },
    });
    const expiredAttempt = await claimPost(
      new Request("http://localhost:3000/api/v1/patients/claim", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          patientCode: walkIn.patient.patientCode,
          claimCode: reissued.claimCode,
        }),
      })
    );
    expect(expiredAttempt.status).toBe(400);

    await db.patientProfile.update({
      where: { id: walkIn.patient.id },
      data: { claimCodeExpiresAt: new Date(Date.now() + 3_600_000) },
    });
    const successClaim = await claimPost(
      new Request("http://localhost:3000/api/v1/patients/claim", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          patientCode: walkIn.patient.patientCode,
          claimCode: reissued.claimCode,
        }),
      })
    );
    expect(successClaim.status).toBe(200);
    const claimedJson = (await successClaim.json()) as {
      patient: Record<string, unknown>;
    };
    expect(claimedJson.patient.userId).toBe(claimer.user.id);
    expect(claimedJson.patient).not.toHaveProperty("claimCodeHash");

    const dbClaimed = await db.patientProfile.findUniqueOrThrow({
      where: { id: walkIn.patient.id },
    });
    expect(dbClaimed.userId).toBe(claimer.user.id);
    expect(dbClaimed.claimCodeHash).toBeNull();
    expect(dbClaimed.claimCodeExpiresAt).toBeNull();

    const meRes = await meGet();
    expect(meRes.status).toBe(200);
    const meJson = (await meRes.json()) as {
      patientProfile: { patientCode: string } | null;
    };
    expect(meJson.patientProfile?.patientCode).toBe(walkIn.patient.patientCode);

    const reclaimAttempt = await claimPost(
      new Request("http://localhost:3000/api/v1/patients/claim", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          patientCode: walkIn.patient.patientCode,
          claimCode: reissued.claimCode,
        }),
      })
    );
    expect(reclaimAttempt.status).toBe(409);

    asActor(bhw.token);
    const reissueClaimed = await claimCodePost(
      new Request(`http://localhost:3000/api/v1/patients/${walkIn.patient.id}/claim-code`, {
        method: "POST",
      }),
      { params: Promise.resolve({ id: walkIn.patient.id }) }
    );
    expect(reissueClaimed.status).toBe(409);
  });
});
