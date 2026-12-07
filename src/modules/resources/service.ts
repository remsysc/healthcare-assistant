import { assertAuthorized, canPerformAction, type ActorContext } from "@/core/auth/rbac";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
  ValidationError,
} from "@/core/errors";
import { slugifyResourceTitle } from "@/core/resources/slug";
import { db } from "@/lib/db";
import { recordAuditEvent } from "@/modules/audit/service";
import { isUniqueConstraintError } from "@/modules/patients/code-generator";
import type {
  CreateResourceInput,
  ListResourcesQuery,
  UpdateResourceInput,
} from "@/modules/resources/schemas";

const RESOURCE_SELECT = {
  id: true,
  slug: true,
  category: true,
  title: true,
  summary: true,
  stepsJson: true,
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

export async function listResources(
  actor: ActorContext | null,
  query: ListResourcesQuery
) {
  if (actor) {
    assertAuthorized(actor, "resource:read_published");
  }

  if (query.includeDrafts) {
    if (!actor) {
      throw new UnauthorizedError("Authentication required to view draft resources");
    }
    assertAuthorized(actor, "resource:read_drafts");
  }

  const resources = await db.educationalResource.findMany({
    where: {
      ...(query.includeDrafts ? {} : { isPublished: true }),
      ...(query.category ? { category: query.category } : {}),
      ...(query.q && query.q.length > 0
        ? {
            OR: [
              { title: { contains: query.q, mode: "insensitive" } },
              { summary: { contains: query.q, mode: "insensitive" } },
            ],
          }
        : {}),
    },
    orderBy: [{ category: "asc" }, { title: "asc" }],
    select: RESOURCE_SELECT,
  });

  return { resources };
}

export async function getResourceBySlug(actor: ActorContext | null, slug: string) {
  if (actor) {
    assertAuthorized(actor, "resource:read_published");
  }

  const resource = await db.educationalResource.findUnique({
    where: { slug },
    select: RESOURCE_SELECT,
  });

  if (!resource) {
    throw new NotFoundError("Educational resource not found");
  }

  if (!resource.isPublished) {
    if (!actor) {
      throw new UnauthorizedError("Authentication required to view draft resources");
    }
    if (!canPerformAction(actor, "resource:read_drafts")) {
      throw new ForbiddenError("You do not have permission to view draft resources");
    }
  }

  return { resource };
}

export async function createResource(
  actor: ActorContext,
  input: CreateResourceInput,
  meta: { ipAddress: string | null }
) {
  assertAuthorized(actor, "resource:write");

  const slug = input.slug ?? slugifyResourceTitle(input.title);
  if (!slug) {
    throw new ValidationError("Unable to derive a valid slug from title");
  }

  try {
    const resource = await db.$transaction(async (tx) => {
      const created = await tx.educationalResource.create({
        data: {
          slug,
          category: input.category,
          title: input.title,
          summary: input.summary,
          stepsJson: input.stepsJson,
          isPublished: input.isPublished,
          authorId: actor.userId,
        },
        select: RESOURCE_SELECT,
      });

      await recordAuditEvent(tx, {
        actorId: actor.userId,
        actorRole: actor.role,
        action: "RESOURCE_CREATED",
        resourceType: "EducationalResource",
        resourceId: created.id,
        metadata: { slug: created.slug, isPublished: created.isPublished },
        ipAddress: meta.ipAddress,
      });

      return created;
    });

    return { resource };
  } catch (error) {
    if (isUniqueConstraintError(error, "slug")) {
      throw new ConflictError("An educational resource with this slug already exists");
    }
    throw error;
  }
}

export async function updateResource(
  actor: ActorContext,
  id: string,
  input: UpdateResourceInput,
  meta: { ipAddress: string | null }
) {
  assertAuthorized(actor, "resource:write");

  const existing = await db.educationalResource.findUnique({
    where: { id },
    select: { id: true, slug: true },
  });

  if (!existing) {
    throw new NotFoundError("Educational resource not found");
  }

  const resource = await db.$transaction(async (tx) => {
    const updated = await tx.educationalResource.update({
      where: { id: existing.id },
      data: {
        ...(input.category !== undefined ? { category: input.category } : {}),
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(input.summary !== undefined ? { summary: input.summary } : {}),
        ...(input.stepsJson !== undefined ? { stepsJson: input.stepsJson } : {}),
        ...(input.isPublished !== undefined
          ? { isPublished: input.isPublished }
          : {}),
      },
      select: RESOURCE_SELECT,
    });

    await recordAuditEvent(tx, {
      actorId: actor.userId,
      actorRole: actor.role,
      action: "RESOURCE_UPDATED",
      resourceType: "EducationalResource",
      resourceId: updated.id,
      metadata: { slug: updated.slug, isPublished: updated.isPublished },
      ipAddress: meta.ipAddress,
    });

    return updated;
  });

  return { resource };
}
