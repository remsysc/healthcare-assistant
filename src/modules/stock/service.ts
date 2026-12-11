import { assertAuthorized, type ActorContext } from "@/core/auth/rbac";
import { NotFoundError, UnauthorizedError } from "@/core/errors";
import { db } from "@/lib/db";
import { recordAuditEvent } from "@/modules/audit/service";
import type {
  CreateStockItemInput,
  ListStockQuery,
  UpdateStockItemInput,
} from "@/modules/stock/schemas";

const STOCK_ITEM_SELECT = {
  id: true,
  category: true,
  name: true,
  description: true,
  status: true,
  statusNote: true,
  sortOrder: true,
  isPublished: true,
  createdAt: true,
  updatedAt: true,
  updatedBy: {
    select: {
      id: true,
      fullName: true,
    },
  },
} as const;

export async function listStockItems(
  actor: ActorContext | null,
  query: ListStockQuery
) {
  if (query.includeUnpublished) {
    if (!actor) {
      throw new UnauthorizedError("Authentication required to view hidden stock items");
    }
    assertAuthorized(actor, "stock:manage");
  }

  const items = await db.clinicStockItem.findMany({
    where: {
      ...(query.includeUnpublished ? {} : { isPublished: true }),
      ...(query.category ? { category: query.category } : {}),
    },
    orderBy: [{ category: "asc" }, { sortOrder: "asc" }, { name: "asc" }],
    select: STOCK_ITEM_SELECT,
  });

  return { items };
}

export async function createStockItem(
  actor: ActorContext,
  input: CreateStockItemInput,
  meta: { ipAddress: string | null }
) {
  assertAuthorized(actor, "stock:manage");

  const item = await db.$transaction(async (tx) => {
    const created = await tx.clinicStockItem.create({
      data: {
        category: input.category,
        name: input.name,
        description: input.description,
        status: input.status,
        statusNote: input.statusNote ?? null,
        sortOrder: input.sortOrder,
        isPublished: input.isPublished,
        updatedById: actor.userId,
      },
      select: STOCK_ITEM_SELECT,
    });

    await recordAuditEvent(tx, {
      actorId: actor.userId,
      actorRole: actor.role,
      action: "CLINIC_STOCK_CREATED",
      resourceType: "ClinicStockItem",
      resourceId: created.id,
      metadata: {
        category: created.category,
        name: created.name,
        status: created.status,
        isPublished: created.isPublished,
      },
      ipAddress: meta.ipAddress,
    });

    return created;
  });

  return { item };
}

export async function updateStockItem(
  actor: ActorContext,
  id: string,
  input: UpdateStockItemInput,
  meta: { ipAddress: string | null }
) {
  assertAuthorized(actor, "stock:manage");

  const existing = await db.clinicStockItem.findUnique({
    where: { id },
    select: { id: true, name: true, status: true, isPublished: true },
  });

  if (!existing) {
    throw new NotFoundError("Clinic stock item not found");
  }

  const item = await db.$transaction(async (tx) => {
    const updated = await tx.clinicStockItem.update({
      where: { id },
      data: {
        ...(input.category !== undefined ? { category: input.category } : {}),
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.status !== undefined ? { status: input.status } : {}),
        ...(input.statusNote !== undefined ? { statusNote: input.statusNote } : {}),
        ...(input.sortOrder !== undefined ? { sortOrder: input.sortOrder } : {}),
        ...(input.isPublished !== undefined ? { isPublished: input.isPublished } : {}),
        updatedById: actor.userId,
      },
      select: STOCK_ITEM_SELECT,
    });

    await recordAuditEvent(tx, {
      actorId: actor.userId,
      actorRole: actor.role,
      action: "CLINIC_STOCK_UPDATED",
      resourceType: "ClinicStockItem",
      resourceId: updated.id,
      metadata: {
        previousStatus: existing.status,
        newStatus: updated.status,
        isPublished: updated.isPublished,
      },
      ipAddress: meta.ipAddress,
    });

    return updated;
  });

  return { item };
}

export async function deleteStockItem(
  actor: ActorContext,
  id: string,
  meta: { ipAddress: string | null }
) {
  assertAuthorized(actor, "stock:manage");

  const existing = await db.clinicStockItem.findUnique({
    where: { id },
    select: { id: true, name: true, category: true },
  });

  if (!existing) {
    throw new NotFoundError("Clinic stock item not found");
  }

  await db.$transaction(async (tx) => {
    await tx.clinicStockItem.delete({ where: { id } });

    await recordAuditEvent(tx, {
      actorId: actor.userId,
      actorRole: actor.role,
      action: "CLINIC_STOCK_DELETED",
      resourceType: "ClinicStockItem",
      resourceId: existing.id,
      metadata: {
        name: existing.name,
        category: existing.category,
      },
      ipAddress: meta.ipAddress,
    });
  });

  return { deleted: true, id: existing.id };
}
