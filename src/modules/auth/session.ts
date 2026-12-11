import { createHash, randomBytes } from "node:crypto";
import type { Prisma, PrismaClient, UserRole, UserStatus } from "@prisma/client";
import { cookies } from "next/headers";
import type { ActorContext } from "@/core/auth/rbac";
import { UnauthorizedError } from "@/core/errors";
import { db } from "@/lib/db";
import { getEnv } from "@/lib/env";

export const SESSION_COOKIE_NAME = "bhc_session";
export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export interface SessionUser extends ActorContext {
  email: string;
  fullName: string;
}

export interface AuthenticatedSession {
  sessionId: string;
  expiresAt: Date;
  user: SessionUser;
}

export interface PublicUser {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  status: UserStatus;
  createdAt: Date;
}

type SessionDbClient = Prisma.TransactionClient | PrismaClient;

export function generateSessionToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashSessionToken(rawToken: string): string {
  return createHash("sha256").update(rawToken).digest("hex");
}

export function buildSessionCookieOptions(expiresAt: Date) {
  const isHttps = getEnv().APP_URL.startsWith("https://");
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    path: "/",
    secure: isHttps,
    expires: expiresAt,
  };
}

export function buildExpiredCookieOptions() {
  const isHttps = getEnv().APP_URL.startsWith("https://");
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    path: "/",
    secure: isHttps,
    maxAge: 0,
  };
}

export async function createSession(
  client: SessionDbClient,
  userId: string,
  now = new Date()
): Promise<{ rawToken: string; sessionId: string; expiresAt: Date }> {
  const rawToken = generateSessionToken();
  const sessionId = hashSessionToken(rawToken);
  const expiresAt = new Date(now.getTime() + SESSION_TTL_MS);

  await client.session.create({
    data: {
      id: sessionId,
      userId,
      expiresAt,
    },
  });

  return { rawToken, sessionId, expiresAt };
}

export async function resolveSessionToken(
  rawToken: string,
  now = new Date()
): Promise<AuthenticatedSession | null> {
  if (!rawToken) {
    return null;
  }

  const sessionId = hashSessionToken(rawToken);
  const session = await db.session.findUnique({
    where: { id: sessionId },
    select: {
      id: true,
      expiresAt: true,
      user: {
        select: {
          id: true,
          email: true,
          fullName: true,
          role: true,
          status: true,
        },
      },
    },
  });

  if (!session) {
    return null;
  }

  if (session.expiresAt.getTime() <= now.getTime()) {
    return null;
  }

  if (session.user.status !== "ACTIVE") {
    return null;
  }

  return {
    sessionId: session.id,
    expiresAt: session.expiresAt,
    user: {
      userId: session.user.id,
      email: session.user.email,
      fullName: session.user.fullName,
      role: session.user.role,
      status: session.user.status,
    },
  };
}

export async function getOptionalSession(): Promise<AuthenticatedSession | null> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!rawToken) {
    return null;
  }

  return resolveSessionToken(rawToken);
}

export async function requireSession(): Promise<AuthenticatedSession> {
  const session = await getOptionalSession();
  if (!session) {
    throw new UnauthorizedError("Authentication required");
  }
  return session;
}

export async function revokeSessionToken(rawToken: string): Promise<void> {
  if (!rawToken) {
    return;
  }

  const sessionId = hashSessionToken(rawToken);
  await db.session.deleteMany({
    where: { id: sessionId },
  });
}

export async function revokeAllUserSessions(
  client: SessionDbClient,
  userId: string
): Promise<void> {
  await client.session.deleteMany({
    where: { userId },
  });
}
