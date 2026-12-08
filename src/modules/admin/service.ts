import { assertAuthorized, type ActorContext } from "@/core/auth/rbac";
import { ConflictError, NotFoundError, ValidationError } from "@/core/errors";
import { db } from "@/lib/db";
import { recordAuditEvent } from "@/modules/audit/service";
import { hashPassword } from "@/modules/auth/password";
import { revokeAllUserSessions } from "@/modules/auth/session";
import { isUniqueConstraintError } from "@/modules/patients/code-generator";
import type {
  CreateAdminUserInput,
  ListAdminUsersQuery,
  ListAuditLogsQuery,
  UpdateAdminUserInput,
} from "@/modules/admin/schemas";

const PUBLIC_ADMIN_USER_SELECT = {
  id: true,
  email: true,
  fullName: true,
  role: true,
  status: true,
  createdAt: true,
  updatedAt: true,
} as const;

export async function listAdminUsers(
  actor: ActorContext,
  query: ListAdminUsersQuery
) {
  assertAuthorized(actor, "admin:manage_users");

  const users = await db.user.findMany({
    where: {
      ...(query.role ? { role: query.role } : {}),
      ...(query.status ? { status: query.status } : {}),
      ...(query.q && query.q.length > 0
        ? {
            OR: [
              { email: { contains: query.q, mode: "insensitive" } },
              { fullName: { contains: query.q, mode: "insensitive" } },
            ],
          }
        : {}),
    },
    orderBy: [{ createdAt: "desc" }],
    take: 100,
    select: PUBLIC_ADMIN_USER_SELECT,
  });

  return { users };
}

export async function createAdminUser(
  actor: ActorContext,
  input: CreateAdminUserInput,
  meta: { ipAddress: string | null }
) {
  assertAuthorized(actor, "admin:manage_users");

  const passwordHash = await hashPassword(input.password);

  try {
    const user = await db.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: {
          email: input.email,
          passwordHash,
          fullName: input.fullName,
          role: input.role,
          status: input.status,
        },
        select: PUBLIC_ADMIN_USER_SELECT,
      });

      await recordAuditEvent(tx, {
        actorId: actor.userId,
        actorRole: actor.role,
        action: "ADMIN_USER_CREATED",
        resourceType: "User",
        resourceId: created.id,
        metadata: {
          email: created.email,
          role: created.role,
          status: created.status,
        },
        ipAddress: meta.ipAddress,
      });

      return created;
    });

    return { user };
  } catch (error) {
    if (isUniqueConstraintError(error, "email")) {
      throw new ConflictError("An account with this email already exists");
    }
    throw error;
  }
}

export async function updateAdminUser(
  actor: ActorContext,
  targetUserId: string,
  input: UpdateAdminUserInput,
  meta: { ipAddress: string | null }
) {
  assertAuthorized(actor, "admin:manage_users");

  const existing = await db.user.findUnique({
    where: { id: targetUserId },
    select: {
      id: true,
      email: true,
      role: true,
      status: true,
    },
  });

  if (!existing) {
    throw new NotFoundError("User account not found");
  }

  if (existing.id === actor.userId) {
    if (input.status === "DEACTIVATED") {
      throw new ValidationError("Administrators cannot deactivate their own account");
    }
    if (input.role && input.role !== "ADMIN") {
      throw new ValidationError("Administrators cannot remove their own ADMIN role");
    }
  }

  const passwordHash = input.password
    ? await hashPassword(input.password)
    : undefined;

  const user = await db.$transaction(async (tx) => {
    const updated = await tx.user.update({
      where: { id: existing.id },
      data: {
        ...(input.fullName !== undefined ? { fullName: input.fullName } : {}),
        ...(input.role !== undefined ? { role: input.role } : {}),
        ...(input.status !== undefined ? { status: input.status } : {}),
        ...(passwordHash !== undefined ? { passwordHash } : {}),
      },
      select: PUBLIC_ADMIN_USER_SELECT,
    });

    if (input.status === "DEACTIVATED") {
      await revokeAllUserSessions(tx, existing.id);
      await recordAuditEvent(tx, {
        actorId: actor.userId,
        actorRole: actor.role,
        action: "ADMIN_USER_DEACTIVATED",
        resourceType: "User",
        resourceId: existing.id,
        metadata: { email: updated.email },
        ipAddress: meta.ipAddress,
      });
    } else if (input.role && input.role !== existing.role) {
      await recordAuditEvent(tx, {
        actorId: actor.userId,
        actorRole: actor.role,
        action: "ADMIN_USER_ROLE_CHANGED",
        resourceType: "User",
        resourceId: existing.id,
        metadata: {
          previousRole: existing.role,
          newRole: updated.role,
        },
        ipAddress: meta.ipAddress,
      });
    } else {
      await recordAuditEvent(tx, {
        actorId: actor.userId,
        actorRole: actor.role,
        action: "ADMIN_USER_UPDATED",
        resourceType: "User",
        resourceId: existing.id,
        metadata: {
          status: updated.status,
          passwordRotated: Boolean(passwordHash),
        },
        ipAddress: meta.ipAddress,
      });
    }

    return updated;
  });

  return { user };
}

export async function listAuditLogs(
  actor: ActorContext,
  query: ListAuditLogsQuery
) {
  assertAuthorized(actor, "admin:read_audit_logs");

  const where = {
    ...(query.actorId ? { actorId: query.actorId } : {}),
    ...(query.action ? { action: query.action } : {}),
    ...(query.resourceType ? { resourceType: query.resourceType } : {}),
    ...(query.from || query.to
      ? {
          createdAt: {
            ...(query.from ? { gte: query.from } : {}),
            ...(query.to ? { lte: query.to } : {}),
          },
        }
      : {}),
  };

  const skip = (query.page - 1) * query.pageSize;

  const [logs, total] = await Promise.all([
    db.auditLog.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip,
      take: query.pageSize,
      select: {
        id: true,
        actorId: true,
        actorRole: true,
        action: true,
        resourceType: true,
        resourceId: true,
        metadataJson: true,
        ipAddress: true,
        createdAt: true,
        actor: {
          select: {
            email: true,
            fullName: true,
            role: true,
          },
        },
      },
    }),
    db.auditLog.count({ where }),
  ]);

  return {
    logs,
    pagination: {
      page: query.page,
      pageSize: query.pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
    },
  };
}

export async function getAdminSystemHealth(actor: ActorContext) {
  assertAuthorized(actor, "admin:read_health");

  const startedAt = Date.now();
  await db.$queryRaw`SELECT 1`;
  const dbLatencyMs = Date.now() - startedAt;

  const [
    usersByRoleStatus,
    patientCount,
    activePrescriptions,
    notificationsByStatus,
    lastTick,
  ] = await Promise.all([
    db.user.groupBy({
      by: ["role", "status"],
      _count: { _all: true },
    }),
    db.patientProfile.count(),
    db.prescription.count({ where: { status: "ACTIVE" } }),
    db.notification.groupBy({
      by: ["status"],
      _count: { _all: true },
    }),
    db.auditLog.findFirst({
      where: { action: "REMINDER_DISPATCH_RAN" },
      orderBy: { createdAt: "desc" },
      select: { createdAt: true, metadataJson: true },
    }),
  ]);

  return {
    status: "ok",
    dbLatencyMs,
    usersByRoleStatus: usersByRoleStatus.map((row) => ({
      role: row.role,
      status: row.status,
      count: row._count._all,
    })),
    patientCount,
    activePrescriptions,
    notificationsByStatus: notificationsByStatus.map((row) => ({
      status: row.status,
      count: row._count._all,
    })),
    lastReminderTickAt: lastTick?.createdAt ?? null,
    lastReminderTickMeta: lastTick?.metadataJson ?? null,
  };
}

export async function getAdminDashboardMetrics(actor: ActorContext) {
  assertAuthorized(actor, "admin:read_health");

  const [activeUsers, activeSessions, totalAudits] = await Promise.all([
    db.user.count({ where: { status: "ACTIVE" } }),
    db.session.count({ where: { expiresAt: { gt: new Date() } } }),
    db.auditLog.count(),
  ]);

  return { activeUsers, activeSessions, totalAudits };
}
