import { describe, expect, it } from "vitest";
import { canPerformAction } from "@/core/auth/rbac";
import {
  ADVISORY_CATEGORIES,
  ADVISORY_CATEGORY_META,
  STOCK_CATEGORIES,
  STOCK_CATEGORY_META,
  STOCK_STATUSES,
  STOCK_STATUS_META,
  formatStockBadgeLabel,
} from "@/core/clinic-board/registry";

describe("clinic-board registry", () => {
  it("defines metadata for every stock category, status, and advisory category", () => {
    for (const category of STOCK_CATEGORIES) {
      expect(STOCK_CATEGORY_META[category].label.length).toBeGreaterThan(0);
    }
    for (const status of STOCK_STATUSES) {
      const meta = STOCK_STATUS_META[status] as Record<string, unknown>;
      expect(STOCK_STATUS_META[status].label.length).toBeGreaterThan(0);
      expect(meta.badgeClass).toBeUndefined();
      expect(meta.dotClass).toBeUndefined();
    }
    for (const category of ADVISORY_CATEGORIES) {
      const meta = ADVISORY_CATEGORY_META[category] as Record<string, unknown>;
      expect(ADVISORY_CATEGORY_META[category].label.length).toBeGreaterThan(0);
      expect(meta.badgeClass).toBeUndefined();
    }
  });

  it("uses custom status note when provided and falls back to status label", () => {
    expect(formatStockBadgeLabel("RESTOCKING", "Restocking Thu")).toBe(
      "Restocking Thu"
    );
    expect(formatStockBadgeLabel("RESTOCKING", "   ")).toBe("Restocking");
    expect(formatStockBadgeLabel("LIMITED", null)).toBe("Limited Stock");
    expect(formatStockBadgeLabel("OUT_OF_STOCK")).toBe("Out of Stock");
  });
});

describe("clinic-board RBAC", () => {
  it("allows only active ADMIN and BHW to manage stock and advisories", () => {
    expect(
      canPerformAction({ userId: "a1", role: "ADMIN", status: "ACTIVE" }, "stock:manage")
    ).toBe(true);
    expect(
      canPerformAction({ userId: "a1", role: "ADMIN", status: "ACTIVE" }, "advisory:manage")
    ).toBe(true);
    expect(
      canPerformAction({ userId: "b1", role: "BHW", status: "ACTIVE" }, "stock:manage")
    ).toBe(true);
    expect(
      canPerformAction({ userId: "b1", role: "BHW", status: "ACTIVE" }, "advisory:manage")
    ).toBe(true);

    expect(
      canPerformAction(
        { userId: "p1", role: "PROFESSIONAL", status: "ACTIVE" },
        "stock:manage"
      )
    ).toBe(false);
    expect(
      canPerformAction(
        { userId: "p1", role: "PROFESSIONAL", status: "ACTIVE" },
        "advisory:manage"
      )
    ).toBe(false);
    expect(
      canPerformAction({ userId: "c1", role: "CITIZEN", status: "ACTIVE" }, "stock:manage")
    ).toBe(false);
    expect(
      canPerformAction(
        { userId: "c1", role: "CITIZEN", status: "ACTIVE" },
        "advisory:manage"
      )
    ).toBe(false);
    expect(
      canPerformAction(
        { userId: "b2", role: "BHW", status: "DEACTIVATED" },
        "stock:manage"
      )
    ).toBe(false);
  });
});
