import { describe, expect, it } from "vitest";
import { assertAuthorized, canPerformAction, type ActorContext } from "@/core/auth/rbac";
import { ForbiddenError } from "@/core/errors";

const citizen: ActorContext = {
  userId: "user-citizen-1",
  role: "CITIZEN",
  status: "ACTIVE",
};

const bhw: ActorContext = {
  userId: "user-bhw-1",
  role: "BHW",
  status: "ACTIVE",
};

const professional: ActorContext = {
  userId: "user-prof-1",
  role: "PROFESSIONAL",
  status: "ACTIVE",
};

const admin: ActorContext = {
  userId: "user-admin-1",
  role: "ADMIN",
  status: "ACTIVE",
};

describe("RBAC authorization policy", () => {
  it("allows citizen to read own prescription PDF and denies reading another citizen's", () => {
    expect(canPerformAction(citizen, "prescription:pdf", "user-citizen-1")).toBe(true);
    expect(canPerformAction(citizen, "prescription:pdf", "user-citizen-2")).toBe(false);
    expect(canPerformAction(citizen, "prescription:pdf", null)).toBe(false);
  });

  it("allows BHW to search patients and issue claim codes, but denies issuing prescriptions", () => {
    expect(canPerformAction(bhw, "patient:search")).toBe(true);
    expect(canPerformAction(bhw, "patient:issue_claim_code")).toBe(true);
    expect(canPerformAction(bhw, "prescription:issue")).toBe(false);
  });

  it("allows professionals to create consultations and issue prescriptions, but denies admin endpoints", () => {
    expect(canPerformAction(professional, "consultation:create")).toBe(true);
    expect(canPerformAction(professional, "prescription:issue")).toBe(true);
    expect(canPerformAction(professional, "admin:manage_users")).toBe(false);
  });

  it("allows admin to manage users and read audit logs, but denies clinical prescribing", () => {
    expect(canPerformAction(admin, "admin:manage_users")).toBe(true);
    expect(canPerformAction(admin, "admin:read_audit_logs")).toBe(true);
    expect(canPerformAction(admin, "prescription:issue")).toBe(false);
  });

  it("blocks deactivated accounts regardless of role and throws ForbiddenError on assert", () => {
    const deactivatedAdmin: ActorContext = { ...admin, status: "DEACTIVATED" };
    expect(canPerformAction(deactivatedAdmin, "admin:manage_users")).toBe(false);
    expect(() => assertAuthorized(deactivatedAdmin, "admin:manage_users")).toThrow(ForbiddenError);
  });
});
