import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import {
  actAs,
  clearSession,
  getFixturePasswordHash,
  resetDatabase,
} from "./harness";
import { GET as stockGet, POST as stockPost } from "@/app/api/v1/stock/route";
import {
  DELETE as stockDelete,
  PATCH as stockPatch,
} from "@/app/api/v1/stock/[id]/route";
import {
  GET as advisoriesGet,
  POST as advisoriesPost,
} from "@/app/api/v1/advisories/route";
import {
  DELETE as advisoryDelete,
  PATCH as advisoryPatch,
} from "@/app/api/v1/advisories/[id]/route";

describe("Clinic Board (Stock & Health Advisories) integration", () => {
  let bhwId = "";
  let adminId = "";
  let citizenId = "";

  beforeAll(async () => {
    await db.$connect();
  });

  beforeEach(async () => {
    await resetDatabase();
    const passwordHash = await getFixturePasswordHash();

    const [bhw, admin, citizen] = await Promise.all([
      db.user.create({
        data: {
          email: "bhw@board.local",
          passwordHash,
          fullName: "BHW Board",
          role: "BHW",
        },
        select: { id: true },
      }),
      db.user.create({
        data: {
          email: "admin@board.local",
          passwordHash,
          fullName: "Admin Board",
          role: "ADMIN",
        },
        select: { id: true },
      }),
      db.user.create({
        data: {
          email: "cit@board.local",
          passwordHash,
          fullName: "Citizen Board",
          role: "CITIZEN",
        },
        select: { id: true },
      }),
    ]);

    bhwId = bhw.id;
    adminId = admin.id;
    citizenId = citizen.id;
  });

  afterAll(async () => {
    await db.$disconnect();
  });

  it("manages stock CRUD, filters public vs unpublished items, validates inputs, and writes AuditLog", async () => {
    await actAs(bhwId);

    const createPublishedRes = await stockPost(
      new Request("http://localhost:3000/api/v1/stock", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          category: "MEDICINE",
          name: "Metformin 500mg",
          description: "Diabetes maintenance supply",
          status: "AVAILABLE",
          statusNote: "   ",
          sortOrder: 1,
          isPublished: true,
        }),
      })
    );
    expect(createPublishedRes.status).toBe(201);
    const { item: publishedItem } = (await createPublishedRes.json()) as {
      item: { id: string; statusNote: string | null };
    };
    expect(publishedItem.statusNote).toBeNull();

    const createDraftRes = await stockPost(
      new Request("http://localhost:3000/api/v1/stock", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          category: "VACCINE",
          name: "Flu Vaccine",
          description: "Seasonal stock awaiting cold-chain check",
          status: "RESTOCKING",
          isPublished: false,
        }),
      })
    );
    expect(createDraftRes.status).toBe(201);

    const invalidRes = await stockPost(
      new Request("http://localhost:3000/api/v1/stock", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ category: "MEDICINE", name: "A", description: "x" }),
      })
    );
    expect(invalidRes.status).toBe(400);

    clearSession();
    const publicRes = await stockGet(
      new Request("http://localhost:3000/api/v1/stock?category=MEDICINE")
    );
    expect(publicRes.status).toBe(200);
    const publicBody = (await publicRes.json()) as {
      items: Array<{ id: string; name: string }>;
    };
    expect(publicBody.items).toHaveLength(1);
    expect(publicBody.items[0]?.name).toBe("Metformin 500mg");

    await actAs(citizenId);
    const citizenDraftRes = await stockGet(
      new Request("http://localhost:3000/api/v1/stock?includeUnpublished=true")
    );
    expect(citizenDraftRes.status).toBe(403);

    await actAs(adminId);
    const adminAllRes = await stockGet(
      new Request("http://localhost:3000/api/v1/stock?includeUnpublished=true")
    );
    expect(adminAllRes.status).toBe(200);
    const adminAllBody = (await adminAllRes.json()) as {
      items: Array<{ id: string }>;
    };
    expect(adminAllBody.items).toHaveLength(2);

    const emptyPatchRes = await stockPatch(
      new Request(`http://localhost:3000/api/v1/stock/${publishedItem.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({}),
      }),
      { params: Promise.resolve({ id: publishedItem.id }) }
    );
    expect(emptyPatchRes.status).toBe(400);

    const patchRes = await stockPatch(
      new Request(`http://localhost:3000/api/v1/stock/${publishedItem.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ status: "LIMITED", statusNote: "Low supply" }),
      }),
      { params: Promise.resolve({ id: publishedItem.id }) }
    );
    expect(patchRes.status).toBe(200);
    const patchBody = (await patchRes.json()) as {
      item: { status: string; statusNote: string };
    };
    expect(patchBody.item.status).toBe("LIMITED");
    expect(patchBody.item.statusNote).toBe("Low supply");

    const updatedRow = await db.clinicStockItem.findUniqueOrThrow({
      where: { id: publishedItem.id },
      select: { updatedById: true },
    });
    expect(updatedRow.updatedById).toBe(adminId);

    const missingPatchRes = await stockPatch(
      new Request("http://localhost:3000/api/v1/stock/00000000-0000-0000-0000-000000000000", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ status: "OUT_OF_STOCK" }),
      }),
      { params: Promise.resolve({ id: "00000000-0000-0000-0000-000000000000" }) }
    );
    expect(missingPatchRes.status).toBe(404);

    const deleteRes = await stockDelete(
      new Request(`http://localhost:3000/api/v1/stock/${publishedItem.id}`, {
        method: "DELETE",
      }),
      { params: Promise.resolve({ id: publishedItem.id }) }
    );
    expect(deleteRes.status).toBe(200);
    expect(await deleteRes.json()).toEqual({
      deleted: true,
      id: publishedItem.id,
    });

    const missingDeleteRes = await stockDelete(
      new Request(`http://localhost:3000/api/v1/stock/${publishedItem.id}`, {
        method: "DELETE",
      }),
      { params: Promise.resolve({ id: publishedItem.id }) }
    );
    expect(missingDeleteRes.status).toBe(404);

    const stockAuditActions = await db.auditLog.findMany({
      where: { resourceType: "ClinicStockItem" },
      orderBy: { createdAt: "asc" },
      select: { action: true },
    });
    expect(stockAuditActions.map((a) => a.action)).toEqual([
      "CLINIC_STOCK_CREATED",
      "CLINIC_STOCK_CREATED",
      "CLINIC_STOCK_UPDATED",
      "CLINIC_STOCK_DELETED",
    ]);
  });

  it("manages health advisories CRUD, public filtering, 400/404 handling, and AuditLog", async () => {
    await actAs(adminId);

    const createPublishedRes = await advisoriesPost(
      new Request("http://localhost:3000/api/v1/advisories", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          category: "IMMUNIZATION",
          title: "Wednesday Immunization",
          body: "Bring your child immunization card from 8:00 AM to 12:00 PM.",
          isPublished: true,
        }),
      })
    );
    expect(createPublishedRes.status).toBe(201);
    const { advisory } = (await createPublishedRes.json()) as {
      advisory: { id: string };
    };

    const createDraftRes = await advisoriesPost(
      new Request("http://localhost:3000/api/v1/advisories", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          category: "PUBLIC_HEALTH",
          title: "Draft Dengue Alert",
          body: "Pending barangay captain review before publishing.",
          isPublished: false,
        }),
      })
    );
    expect(createDraftRes.status).toBe(201);

    clearSession();
    const publicRes = await advisoriesGet(
      new Request("http://localhost:3000/api/v1/advisories?category=IMMUNIZATION")
    );
    expect(publicRes.status).toBe(200);
    const publicBody = (await publicRes.json()) as {
      advisories: Array<{ id: string; title: string }>;
    };
    expect(publicBody.advisories).toHaveLength(1);
    expect(publicBody.advisories[0]?.title).toBe("Wednesday Immunization");

    await actAs(bhwId);
    const bhwAllRes = await advisoriesGet(
      new Request("http://localhost:3000/api/v1/advisories?includeUnpublished=true")
    );
    expect(bhwAllRes.status).toBe(200);
    const bhwAllBody = (await bhwAllRes.json()) as {
      advisories: Array<{ id: string }>;
    };
    expect(bhwAllBody.advisories).toHaveLength(2);

    const patchRes = await advisoryPatch(
      new Request(`http://localhost:3000/api/v1/advisories/${advisory.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ title: "Wednesday & Friday Immunization" }),
      }),
      { params: Promise.resolve({ id: advisory.id }) }
    );
    expect(patchRes.status).toBe(200);

    const deleteRes = await advisoryDelete(
      new Request(`http://localhost:3000/api/v1/advisories/${advisory.id}`, {
        method: "DELETE",
      }),
      { params: Promise.resolve({ id: advisory.id }) }
    );
    expect(deleteRes.status).toBe(200);
    expect(await deleteRes.json()).toEqual({ deleted: true, id: advisory.id });

    const missingRes = await advisoryDelete(
      new Request(`http://localhost:3000/api/v1/advisories/${advisory.id}`, {
        method: "DELETE",
      }),
      { params: Promise.resolve({ id: advisory.id }) }
    );
    expect(missingRes.status).toBe(404);

    const auditActions = await db.auditLog.findMany({
      where: { resourceType: "HealthAdvisory" },
      orderBy: { createdAt: "asc" },
      select: { action: true },
    });
    expect(auditActions.map((a) => a.action)).toEqual([
      "HEALTH_ADVISORY_CREATED",
      "HEALTH_ADVISORY_CREATED",
      "HEALTH_ADVISORY_UPDATED",
      "HEALTH_ADVISORY_DELETED",
    ]);
  });
});
