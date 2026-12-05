import { Prisma, UserRole, UserStatus } from "@prisma/client";
import { ConflictError, NotFoundError, UnauthorizedError } from "@/core/errors";
import { formatPatientCode } from "@/core/patients/patient-code";
import { db } from "@/lib/db";
import { recordAuditEvent } from "@/modules/audit/service";
import { hashPassword, verifyPassword } from "@/modules/auth/password";
import type { LoginInput, RegisterInput } from "@/modules/auth/schemas";
import {
  createSession,
  resolveSessionToken,
  revokeSessionToken,
  type PublicUser,
} from "@/modules/auth/session";

export interface AuthRequestMeta {
  ipAddress: string | null;
}

export interface PublicPatientProfile {
  id: string;
  patientCode: string;
  fullName: string;
  birthDate: Date;
  sex: string;
  phone: string | null;
  address: string | null;
  bloodType: string | null;
  allergies: string[];
  chronicConditions: string[];
  emergencyContactName: string | null;
  emergencyContactPhone: string | null;
  createdAt: Date;
  updatedAt: Date;
}

const PUBLIC_USER_SELECT = {
  id: true,
  email: true,
  fullName: true,
  role: true,
  status: true,
  createdAt: true,
} satisfies Prisma.UserSelect;

const PUBLIC_PATIENT_SELECT = {
  id: true,
  patientCode: true,
  fullName: true,
  birthDate: true,
  sex: true,
  phone: true,
  address: true,
  bloodType: true,
  allergies: true,
  chronicConditions: true,
  emergencyContactName: true,
  emergencyContactPhone: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.PatientProfileSelect;

const DUMMY_ARGON2_HASH =
  "$argon2id$v=19$m=65536,t=3,p=1$AAAAAAAAAAAAAAAAAAAAAA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA";

async function generateNextPatientCode(
  tx: Prisma.TransactionClient,
  now: Date
): Promise<string> {
  const year = now.getUTCFullYear();
  const prefix = `BHC-${year}-`;
  const latest = await tx.patientProfile.findFirst({
    where: { patientCode: { startsWith: prefix } },
    orderBy: { patientCode: "desc" },
    select: { patientCode: true },
  });

  if (!latest) {
    return formatPatientCode(year, 1);
  }

  const suffix = Number(latest.patientCode.slice(prefix.length));
  const nextSequence = Number.isInteger(suffix) && suffix >= 1 ? suffix + 1 : 1;
  return formatPatientCode(year, nextSequence);
}

export async function registerCitizen(
  input: RegisterInput,
  meta: AuthRequestMeta
): Promise<{
  user: PublicUser;
  patientProfile: PublicPatientProfile | null;
  rawToken: string;
  expiresAt: Date;
}> {
  const passwordHash = await hashPassword(input.password);
  const now = new Date();

  try {
    return await db.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          email: input.email,
          passwordHash,
          fullName: input.fullName,
          role: UserRole.CITIZEN,
          status: UserStatus.ACTIVE,
        },
        select: PUBLIC_USER_SELECT,
      });

      let patientProfile: PublicPatientProfile | null = null;
      if (input.patientProfile) {
        const patientCode = await generateNextPatientCode(tx, now);
        patientProfile = await tx.patientProfile.create({
          data: {
            userId: user.id,
            patientCode,
            fullName: user.fullName,
            birthDate: input.patientProfile.birthDate,
            sex: input.patientProfile.sex,
            phone: input.patientProfile.phone ?? null,
            address: input.patientProfile.address ?? null,
            bloodType: input.patientProfile.bloodType ?? null,
            allergies: input.patientProfile.allergies ?? [],
            chronicConditions: input.patientProfile.chronicConditions ?? [],
            emergencyContactName: input.patientProfile.emergencyContactName ?? null,
            emergencyContactPhone: input.patientProfile.emergencyContactPhone ?? null,
            createdById: user.id,
          },
          select: PUBLIC_PATIENT_SELECT,
        });

        await recordAuditEvent(tx, {
          actorId: user.id,
          actorRole: user.role,
          action: "PATIENT_CREATED",
          resourceType: "PatientProfile",
          resourceId: patientProfile.id,
          metadata: { patientCode: patientProfile.patientCode, selfRegistered: true },
          ipAddress: meta.ipAddress,
        });
      }

      const session = await createSession(tx, user.id, now);

      await recordAuditEvent(tx, {
        actorId: user.id,
        actorRole: user.role,
        action: "AUTH_REGISTERED",
        resourceType: "User",
        resourceId: user.id,
        metadata: { hasPatientProfile: Boolean(patientProfile) },
        ipAddress: meta.ipAddress,
      });

      return {
        user,
        patientProfile,
        rawToken: session.rawToken,
        expiresAt: session.expiresAt,
      };
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      throw new ConflictError("An account with this email already exists");
    }
    throw error;
  }
}

export async function loginUser(
  input: LoginInput,
  meta: AuthRequestMeta
): Promise<{
  user: PublicUser;
  patientProfile: PublicPatientProfile | null;
  rawToken: string;
  expiresAt: Date;
}> {
  const userRecord = await db.user.findUnique({
    where: { email: input.email },
    select: {
      ...PUBLIC_USER_SELECT,
      passwordHash: true,
      patientProfile: { select: PUBLIC_PATIENT_SELECT },
    },
  });

  const passwordValid = await verifyPassword(
    input.password,
    userRecord?.passwordHash ?? DUMMY_ARGON2_HASH
  );

  if (!userRecord || !passwordValid) {
    await recordAuditEvent(db, {
      actorId: userRecord?.id ?? null,
      actorRole: userRecord?.role ?? null,
      action: "AUTH_LOGIN_FAILED",
      resourceType: "User",
      resourceId: userRecord?.id ?? input.email,
      metadata: { reason: "INVALID_CREDENTIALS" },
      ipAddress: meta.ipAddress,
    });
    throw new UnauthorizedError("Invalid email or password");
  }

  if (userRecord.status !== UserStatus.ACTIVE) {
    await recordAuditEvent(db, {
      actorId: userRecord.id,
      actorRole: userRecord.role,
      action: "AUTH_LOGIN_FAILED",
      resourceType: "User",
      resourceId: userRecord.id,
      metadata: { reason: "ACCOUNT_DEACTIVATED" },
      ipAddress: meta.ipAddress,
    });
    throw new UnauthorizedError("Account is deactivated");
  }

  const now = new Date();
  const session = await db.$transaction(async (tx) => {
    const created = await createSession(tx, userRecord.id, now);
    await recordAuditEvent(tx, {
      actorId: userRecord.id,
      actorRole: userRecord.role,
      action: "AUTH_LOGIN_SUCCEEDED",
      resourceType: "Session",
      resourceId: created.sessionId,
      ipAddress: meta.ipAddress,
    });
    return created;
  });

  const publicUser: PublicUser = {
    id: userRecord.id,
    email: userRecord.email,
    fullName: userRecord.fullName,
    role: userRecord.role,
    status: userRecord.status,
    createdAt: userRecord.createdAt,
  };

  return {
    user: publicUser,
    patientProfile: userRecord.patientProfile,
    rawToken: session.rawToken,
    expiresAt: session.expiresAt,
  };
}

export async function logoutUser(
  rawToken: string | undefined,
  meta: AuthRequestMeta
): Promise<void> {
  if (!rawToken) {
    return;
  }

  const session = await resolveSessionToken(rawToken);
  await revokeSessionToken(rawToken);

  if (session) {
    await recordAuditEvent(db, {
      actorId: session.user.userId,
      actorRole: session.user.role,
      action: "AUTH_LOGOUT",
      resourceType: "Session",
      resourceId: session.sessionId,
      ipAddress: meta.ipAddress,
    });
  }
}

export async function getCurrentUserWithProfile(userId: string): Promise<{
  user: PublicUser;
  patientProfile: PublicPatientProfile | null;
}> {
  const userRecord = await db.user.findUnique({
    where: { id: userId },
    select: {
      ...PUBLIC_USER_SELECT,
      patientProfile: { select: PUBLIC_PATIENT_SELECT },
    },
  });

  if (!userRecord) {
    throw new NotFoundError("Authenticated user not found");
  }

  return {
    user: {
      id: userRecord.id,
      email: userRecord.email,
      fullName: userRecord.fullName,
      role: userRecord.role,
      status: userRecord.status,
      createdAt: userRecord.createdAt,
    },
    patientProfile: userRecord.patientProfile,
  };
}
