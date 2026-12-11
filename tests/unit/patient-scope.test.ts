import { describe, expect, it } from "vitest";
import {
  evaluatePatientReadScope,
  evaluateRequiredCitizenPatientId,
} from "@/core/auth/patient-scope";
import { assertRoleAuthorized, canRolePerformAction } from "@/core/auth/rbac";
import { ForbiddenError, ValidationError } from "@/core/errors";

const CITIZEN = {
  userId: "user-citizen-1",
  role: "CITIZEN" as const,
  status: "ACTIVE" as const,
};

const BHW = {
  userId: "user-bhw-1",
  role: "BHW" as const,
  status: "ACTIVE" as const,
};

const DEACTIVATED_CITIZEN = {
  userId: "user-citizen-2",
  role: "CITIZEN" as const,
  status: "DEACTIVATED" as const,
};

describe("role capability checks", () => {
  it("checks role capabilities without ownership and rejects deactivated actors", () => {
    expect(canRolePerformAction(CITIZEN, "dose:log_own")).toBe(true);
    expect(canRolePerformAction(BHW, "dose:log_own")).toBe(false);
    expect(canRolePerformAction(DEACTIVATED_CITIZEN, "patient:read")).toBe(false);
    expect(() =>
      assertRoleAuthorized(DEACTIVATED_CITIZEN, "prescription:read")
    ).toThrow(ForbiddenError);
  });
});

describe("evaluatePatientReadScope", () => {
  it("rejects an unlinked citizen querying a foreign patientId with ForbiddenError", () => {
    expect(() =>
      evaluatePatientReadScope(
        CITIZEN,
        "appointment:read",
        null,
        "foreign-patient-id"
      )
    ).toThrow(ForbiddenError);
  });

  it("returns unlinked-citizen when an unlinked citizen omits patientId", () => {
    const scope = evaluatePatientReadScope(CITIZEN, "appointment:read", null);
    expect(scope).toEqual({ kind: "unlinked-citizen" });
  });

  it("rejects a linked citizen querying another patientId with ForbiddenError", () => {
    expect(() =>
      evaluatePatientReadScope(
        CITIZEN,
        "prescription:read",
        { id: "patient-1", userId: CITIZEN.userId },
        "patient-2"
      )
    ).toThrow(ForbiddenError);
  });

  it("scopes a linked citizen to their own patientId", () => {
    const scope = evaluatePatientReadScope(CITIZEN, "referral:read", {
      id: "patient-1",
      userId: CITIZEN.userId,
    });
    expect(scope).toEqual({ kind: "citizen", patientId: "patient-1" });
  });

  it("passes requested patientId through for authorized staff", () => {
    const scope = evaluatePatientReadScope(
      BHW,
      "consultation:read",
      null,
      "patient-9"
    );
    expect(scope).toEqual({ kind: "staff", patientId: "patient-9" });
  });

  it("rejects deactivated actors before inspecting profile", () => {
    expect(() =>
      evaluatePatientReadScope(DEACTIVATED_CITIZEN, "patient:read", {
        id: "patient-2",
        userId: DEACTIVATED_CITIZEN.userId,
      })
    ).toThrow(ForbiddenError);
  });
});

describe("evaluateRequiredCitizenPatientId", () => {
  it("throws ValidationError when citizen has no linked profile", () => {
    expect(() => evaluateRequiredCitizenPatientId(CITIZEN, null)).toThrow(
      ValidationError
    );
  });

  it("throws ForbiddenError when citizen passes a foreign patientId", () => {
    expect(() =>
      evaluateRequiredCitizenPatientId(CITIZEN, "patient-1", "patient-2")
    ).toThrow(ForbiddenError);
  });

  it("returns own patientId for active linked citizen", () => {
    expect(evaluateRequiredCitizenPatientId(CITIZEN, "patient-1")).toBe(
      "patient-1"
    );
  });
});
