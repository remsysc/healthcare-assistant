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

import { db } from "@/lib/db";
import { SESSION_COOKIE_NAME } from "@/modules/auth/session";
import { POST as loginPost } from "@/app/api/v1/auth/login/route";
import { POST as logoutPost } from "@/app/api/v1/auth/logout/route";
import { GET as meGet } from "@/app/api/v1/auth/me/route";
import { POST as registerPost } from "@/app/api/v1/auth/register/route";

function extractCookieValue(setCookieHeader: string | null, name: string): string | null {
  if (!setCookieHeader) {
    return null;
  }
  const match = new RegExp(`${name}=([^;]+)`).exec(setCookieHeader);
  return match?.[1] ?? null;
}

describe("Auth API integration against PostgreSQL", () => {
  beforeAll(async () => {
    await db.$connect();
  });

  beforeEach(async () => {
    cookieJar.clear();
    await db.$executeRawUnsafe(
      'TRUNCATE TABLE "AuditLog", "Session", "PatientProfile", "User" RESTART IDENTITY CASCADE'
    );
  });

  afterAll(async () => {
    await db.$disconnect();
  });

  it("registers a citizen with optional patient profile, sets HTTP-only cookie, and records audit logs", async () => {
    const request = new Request("http://localhost:3000/api/v1/auth/register", {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": "127.0.0.10" },
      body: JSON.stringify({
        email: "  Ana.Cruz@Example.com ",
        password: "StrongPassword123!",
        fullName: "Ana Cruz",
        patientProfile: {
          birthDate: "1990-04-12",
          sex: "FEMALE",
          bloodType: "A+",
          allergies: ["Aspirin"],
        },
      }),
    });

    const response = await registerPost(request);
    expect(response.status).toBe(201);

    const payload = (await response.json()) as {
      user: Record<string, unknown>;
      patientProfile: Record<string, unknown> | null;
    };

    expect(payload.user.email).toBe("ana.cruz@example.com");
    expect(payload.user.role).toBe("CITIZEN");
    expect(payload.user).not.toHaveProperty("passwordHash");
    expect(payload.patientProfile?.patientCode).toMatch(/^BHC-\d{4}-0001$/);

    const setCookie = response.headers.get("set-cookie");
    expect(setCookie).toContain(`${SESSION_COOKIE_NAME}=`);
    expect(setCookie).toContain("HttpOnly");
    expect(setCookie).toContain("SameSite=lax");

    const auditActions = await db.auditLog.findMany({
      orderBy: { createdAt: "asc" },
      select: { action: true, ipAddress: true },
    });
    expect(auditActions.map((row) => row.action)).toEqual([
      "PATIENT_CREATED",
      "AUTH_REGISTERED",
    ]);
    expect(auditActions[0]?.ipAddress).toBe("127.0.0.10");
  });

  it("rejects duplicate email registration with 409 and malformed JSON with 400", async () => {
    const validBody = JSON.stringify({
      email: "dup@example.com",
      password: "StrongPassword123!",
      fullName: "Dup User",
    });

    const first = await registerPost(
      new Request("http://localhost:3000/api/v1/auth/register", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: validBody,
      })
    );
    expect(first.status).toBe(201);

    const duplicate = await registerPost(
      new Request("http://localhost:3000/api/v1/auth/register", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: validBody,
      })
    );
    expect(duplicate.status).toBe(409);

    const malformed = await registerPost(
      new Request("http://localhost:3000/api/v1/auth/register", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: "{bad-json",
      })
    );
    expect(malformed.status).toBe(400);
  });

  it("logs in, resolves /api/v1/auth/me, blocks deactivated accounts, and logs out idempotently", async () => {
    await registerPost(
      new Request("http://localhost:3000/api/v1/auth/register", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email: "citizen@example.com",
          password: "StrongPassword123!",
          fullName: "Citizen One",
        }),
      })
    );

    const unauthMe = await meGet();
    expect(unauthMe.status).toBe(401);

    const badLogin = await loginPost(
      new Request("http://localhost:3000/api/v1/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email: "citizen@example.com",
          password: "WrongPassword!",
        }),
      })
    );
    expect(badLogin.status).toBe(401);

    const goodLogin = await loginPost(
      new Request("http://localhost:3000/api/v1/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email: "citizen@example.com",
          password: "StrongPassword123!",
        }),
      })
    );
    expect(goodLogin.status).toBe(200);

    const token = extractCookieValue(
      goodLogin.headers.get("set-cookie"),
      SESSION_COOKIE_NAME
    );
    expect(token).toBeTruthy();
    cookieJar.set(SESSION_COOKIE_NAME, token as string);

    const meResponse = await meGet();
    expect(meResponse.status).toBe(200);
    const meJson = (await meResponse.json()) as { user: { email: string } };
    expect(meJson.user.email).toBe("citizen@example.com");

    await db.user.update({
      where: { email: "citizen@example.com" },
      data: { status: "DEACTIVATED" },
    });

    const deactivatedMe = await meGet();
    expect(deactivatedMe.status).toBe(401);

    const deactivatedLogin = await loginPost(
      new Request("http://localhost:3000/api/v1/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email: "citizen@example.com",
          password: "StrongPassword123!",
        }),
      })
    );
    expect(deactivatedLogin.status).toBe(401);

    await db.user.update({
      where: { email: "citizen@example.com" },
      data: { status: "ACTIVE" },
    });

    const logoutFirst = await logoutPost(
      new Request("http://localhost:3000/api/v1/auth/logout", { method: "POST" })
    );
    expect(logoutFirst.status).toBe(200);

    const afterLogoutMe = await meGet();
    expect(afterLogoutMe.status).toBe(401);

    const logoutSecond = await logoutPost(
      new Request("http://localhost:3000/api/v1/auth/logout", { method: "POST" })
    );
    expect(logoutSecond.status).toBe(200);
  });
});
