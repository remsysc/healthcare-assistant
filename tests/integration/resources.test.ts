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
import { GET as listResourcesGet, POST as createResourcePost } from "@/app/api/v1/resources/route";
import {
  GET as getResourceBySlugGet,
  PATCH as updateResourcePatch,
} from "@/app/api/v1/resources/[slugOrId]/route";

describe("Educational Resources catalog and authoring integration", () => {
  let adminId = "";
  let doctorId = "";
  let bhwId = "";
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
      'TRUNCATE TABLE "AuditLog", "EducationalResource", "Session", "User" RESTART IDENTITY CASCADE'
    );

    const passwordHash = await hashPassword("HealthCare123!");
    const admin = await db.user.create({
      data: {
        email: "admin@test.local",
        passwordHash,
        fullName: "System Admin",
        role: "ADMIN",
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

    adminId = admin.id;
    doctorId = doctor.id;
    bhwId = bhw.id;
    citizenId = citizen.id;

    await db.educationalResource.create({
      data: {
        slug: "adult-cpr-basic-life-support",
        category: "CPR",
        title: "Adult Hands-Only CPR",
        summary: "Immediate chest compression protocol.",
        stepsJson: [{ step: 1, title: "Check", detail: "Check breathing." }],
        isPublished: true,
        authorId: admin.id,
      },
    });
  });

  afterAll(async () => {
    await db.$disconnect();
  });

  it("allows citizen and BHW to read published guides and rejects drafts and writes with 403", async () => {
    await actAs(adminId);
    const draftRes = await createResourcePost(
      new Request("http://localhost:3000/api/v1/resources", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          category: "FIRST_AID",
          title: "Draft Burn Care",
          summary: "Internal draft guide",
          stepsJson: [{ step: 1, title: "Cool", detail: "Cool with water." }],
          isPublished: false,
        }),
      })
    );
    expect(draftRes.status).toBe(201);
    const { resource: draft } = (await draftRes.json()) as {
      resource: { id: string; slug: string };
    };

    await actAs(citizenId);
    const pubList = await listResourcesGet(
      new Request("http://localhost:3000/api/v1/resources?category=CPR")
    );
    expect(pubList.status).toBe(200);
    const pubBody = (await pubList.json()) as { resources: Array<{ slug: string }> };
    expect(pubBody.resources).toHaveLength(1);

    const draftListForbidden = await listResourcesGet(
      new Request("http://localhost:3000/api/v1/resources?includeDrafts=true")
    );
    expect(draftListForbidden.status).toBe(403);

    const draftDetailForbidden = await getResourceBySlugGet(
      new Request(`http://localhost:3000/api/v1/resources/${draft.slug}`),
      { params: Promise.resolve({ slugOrId: draft.slug }) }
    );
    expect(draftDetailForbidden.status).toBe(403);

    await actAs(bhwId);
    const bhwWriteForbidden = await createResourcePost(
      new Request("http://localhost:3000/api/v1/resources", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          category: "GENERAL",
          title: "Unauthorized Guide",
          summary: "Should fail",
          stepsJson: [{ step: 1, title: "Step", detail: "Detail" }],
        }),
      })
    );
    expect(bhwWriteForbidden.status).toBe(403);

    await actAs(doctorId);
    const publishPatch = await updateResourcePatch(
      new Request(`http://localhost:3000/api/v1/resources/${draft.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ isPublished: true }),
      }),
      { params: Promise.resolve({ slugOrId: draft.id }) }
    );
    expect(publishPatch.status).toBe(200);

    await actAs(bhwId);
    const nowReadable = await getResourceBySlugGet(
      new Request(`http://localhost:3000/api/v1/resources/${draft.slug}`),
      { params: Promise.resolve({ slugOrId: draft.slug }) }
    );
    expect(nowReadable.status).toBe(200);
  });
});
