import { assertAuthorized, type ActorContext } from "@/core/auth/rbac";
import { NotFoundError, UnauthorizedError } from "@/core/errors";
import { db } from "@/lib/db";
import type {
  CreateAdvisoryInput,
  ListAdvisoriesQuery,
  UpdateAdvisoryInput,
} from "@/modules/advisories/schemas";
import { recordAuditEvent } from "@/modules/audit/service";

const ADVISORY_SELECT = {
  id: true,
  category: true,
  title: true,
  body: true,
  sortOrder: true,
  isPublished: true,
  createdAt: true,
  updatedAt: true,
  author: {
    select: {
      id: true,
      fullName: true,
    },
  },
} as const;

export async function listAdvisories(
  actor: ActorContext | null,
  query: ListAdvisoriesQuery
) {
  if (query.includeUnpublished) {
    if (!actor) {
      throw new UnauthorizedError("Authentication required to view draft advisories");
    }
    assertAuthorized(actor, "advisory:manage");
  }

  const advisories = await db.healthAdvisory.findMany({
    where: {
      ...(query.includeUnpublished ? {} : { isPublished: true }),
      ...(query.category ? { category: query.category } : {}),
    },
    orderBy: [{ sortOrder: "asc" }, { updatedAt: "desc" }],
    select: ADVISORY_SELECT,
  });

  return { advisories };
}

export async function createAdvisory(
  actor: ActorContext,
  input: CreateAdvisoryInput,
  meta: { ipAddress: string | null }
) {
  assertAuthorized(actor, "advisory:manage");

  const advisory = await db.$transaction(async (tx) => {
    const created = await tx.healthAdvisory.create({
      data: {
        category: input.category,
        title: input.title,
        body: input.body,
        sortOrder: input.sortOrder,
        isPublished: input.isPublished,
        authorId: actor.userId,
      },
      select: ADVISORY_SELECT,
    });

    await recordAuditEvent(tx, {
      actorId: actor.userId,
      actorRole: actor.role,
      action: "HEALTH_ADVISORY_CREATED",
      resourceType: "HealthAdvisory",
      resourceId: created.id,
      metadata: {
        category: created.category,
        title: created.title,
        isPublished: created.isPublished,
      },
      ipAddress: meta.ipAddress,
    });

    return created;
  });

  return { advisory };
}

export async function updateAdvisory(
  actor: ActorContext,
  id: string,
  input: UpdateAdvisoryInput,
  meta: { ipAddress: string | null }
) {
  assertAuthorized(actor, "advisory:manage");

  const existing = await db.healthAdvisory.findUnique({
    where: { id },
    select: { id: true, title: true, isPublished: true },
  });

  if (!existing) {
    throw new NotFoundError("Health advisory not found");
  }

  const advisory = await db.$transaction(async (tx) => {
    const updated = await tx.healthAdvisory.update({
      where: { id },
      data: {
        ...(input.category !== undefined ? { category: input.category } : {}),
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(input.body !== undefined ? { body: input.body } : {}),
        ...(input.sortOrder !== undefined ? { sortOrder: input.sortOrder } : {}),
        ...(input.isPublished !== undefined ? { isPublished: input.isPublished } : {}),
      },
      select: ADVISORY_SELECT,
    });

    await recordAuditEvent(tx, {
      actorId: actor.userId,
      actorRole: actor.role,
      action: "HEALTH_ADVISORY_UPDATED",
      resourceType: "HealthAdvisory",
      resourceId: updated.id,
      metadata: {
        title: updated.title,
        isPublished: updated.isPublished,
      },
      ipAddress: meta.ipAddress,
    });

    return updated;
  });

  return { advisory };
}

export async function deleteAdvisory(
  actor: ActorContext,
  id: string,
  meta: { ipAddress: string | null }
) {
  assertAuthorized(actor, "advisory:manage");

  const existing = await db.healthAdvisory.findUnique({
    where: { id },
    select: { id: true, title: true, category: true },
  });

  if (!existing) {
    throw new NotFoundError("Health advisory not found");
  }

  await db.$transaction(async (tx) => {
    await tx.healthAdvisory.delete({ where: { id } });

    await recordAuditEvent(tx, {
      actorId: actor.userId,
      actorRole: actor.role,
      action: "HEALTH_ADVISORY_DELETED",
      resourceType: "HealthAdvisory",
      resourceId: existing.id,
      metadata: {
        title: existing.title,
        category: existing.category,
      },
      ipAddress: meta.ipAddress,
    });
  });

  return { deleted: true, id: existing.id };
}
