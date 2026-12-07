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
import { GET as meGet } from "@/app/api/v1/auth/me/route";
import {
  GET as adminUsersGet,
  POST as adminUsersPost,
} from "@/app/api/v1/admin/users/route";
import { PATCH as adminUserPatch } from "@/app/api/v1/admin/users/[id]/route";
import { GET as adminAuditLogsGet } from "@/app/api/v1/admin/audit-logs/route";
import { GET as adminHealthGet } from "@/app/api/v1/admin/health/route";

describe("Admin Console, User Governance, Health, and Audit Logs integration", () => {
  let adminId = "";
  let bhwId = "";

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
      'TRUNCATE TABLE "AuditLog", "Session", "User" RESTART IDENTITY CASCADE'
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
    const bhw = await db.user.create({
      data: {
        email: "bhw@test.local",
        passwordHash,
        fullName: "Maria Santos",
        role: "BHW",
      },
    });

    adminId = admin.id;
    bhwId = bhw.id;
  });

  afterAll(async () => {
    await db.$disconnect();
  });

  it("manages users, revokes sessions on deactivation, filters audit logs, and returns health", async () => {
    await actAs(bhwId);
    const forbiddenUsers = await adminUsersGet(
      new Request("http://localhost:3000/api/v1/admin/users")
    );
    expect(forbiddenUsers.status).toBe(403);
    const forbiddenHealth = await adminHealthGet();
    expect(forbiddenHealth.status).toBe(403);

    await actAs(adminId);
    const createRes = await adminUsersPost(
      new Request("http://localhost:3000/api/v1/admin/users", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email: "staff@test.local",
          password: "StaffPassword123!",
          fullName: "Clinic Staff",
          role: "BHW",
        }),
      })
    );
    expect(createRes.status).toBe(201);
    const createdBody = (await createRes.json()) as {
      user: Record<string, unknown> & { id: string };
    };
    expect(createdBody.user).not.toHaveProperty("passwordHash");

    const staffSession = await createSession(db, createdBody.user.id);

    const rolePatch = await adminUserPatch(
      new Request(`http://localhost:3000/api/v1/admin/users/${createdBody.user.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ role: "PROFESSIONAL" }),
      }),
      { params: Promise.resolve({ id: createdBody.user.id }) }
    );
    expect(rolePatch.status).toBe(200);

    const deactivatePatch = await adminUserPatch(
      new Request(`http://localhost:3000/api/v1/admin/users/${createdBody.user.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ status: "DEACTIVATED" }),
      }),
      { params: Promise.resolve({ id: createdBody.user.id }) }
    );
    expect(deactivatePatch.status).toBe(200);

    cookieJar.clear();
    cookieJar.set(SESSION_COOKIE_NAME, staffSession.rawToken);
    const meAfterDeactivate = await meGet();
    expect(meAfterDeactivate.status).toBe(401);

    await actAs(adminId);
    const auditRes = await adminAuditLogsGet(
      new Request(
        "http://localhost:3000/api/v1/admin/audit-logs?action=ADMIN_USER_DEACTIVATED"
      )
    );
    expect(auditRes.status).toBe(200);
    const auditBody = (await auditRes.json()) as {
      logs: Array<{ action: string; resourceId: string }>;
    };
    expect(auditBody.logs).toHaveLength(1);
    expect(auditBody.logs[0]?.resourceId).toBe(createdBody.user.id);

    const healthRes = await adminHealthGet();
    expect(healthRes.status).toBe(200);
    const healthBody = (await healthRes.json()) as {
      status: string;
      dbLatencyMs: number;
    };
    expect(healthBody.status).toBe("ok");
    expect(healthBody.dbLatencyMs).toBeGreaterThanOrEqual(0);
  });
});
