import { beforeEach, describe, expect, it, vi } from "vitest";
import { ForbiddenError, ValidationError } from "@/core/errors";

const findUniqueMock = vi.fn();

vi.mock("@/lib/db", () => ({
  db: {
    patientProfile: {
      findUnique: (...args: unknown[]) => findUniqueMock(...args),
    },
  },
}));

import {
  resolvePatientReadScope,
  resolveRequiredCitizenPatientId,
} from "@/modules/patients/scope";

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

describe("resolvePatientReadScope", () => {
  beforeEach(() => {
    findUniqueMock.mockReset();
  });

  it("rejects an unlinked citizen querying a foreign patientId with ForbiddenError", async () => {
    findUniqueMock.mockResolvedValueOnce(null);

    await expect(
      resolvePatientReadScope(CITIZEN, "appointment:read", "foreign-patient-id")
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("returns unlinked-citizen when an unlinked citizen omits patientId", async () => {
    findUniqueMock.mockResolvedValueOnce(null);

    const scope = await resolvePatientReadScope(CITIZEN, "appointment:read");
    expect(scope).toEqual({ kind: "unlinked-citizen" });
  });

  it("rejects a linked citizen querying another patientId with ForbiddenError", async () => {
    findUniqueMock.mockResolvedValueOnce({
      id: "patient-1",
      userId: CITIZEN.userId,
    });

    await expect(
      resolvePatientReadScope(CITIZEN, "prescription:read", "patient-2")
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("scopes a linked citizen to their own patientId", async () => {
    findUniqueMock.mockResolvedValueOnce({
      id: "patient-1",
      userId: CITIZEN.userId,
    });

    const scope = await resolvePatientReadScope(CITIZEN, "referral:read");
    expect(scope).toEqual({ kind: "citizen", patientId: "patient-1" });
  });

  it("passes requested patientId through for authorized staff", async () => {
    const scope = await resolvePatientReadScope(BHW, "consultation:read", "patient-9");
    expect(scope).toEqual({ kind: "staff", patientId: "patient-9" });
    expect(findUniqueMock).not.toHaveBeenCalled();
  });
});

describe("resolveRequiredCitizenPatientId", () => {
  beforeEach(() => {
    findUniqueMock.mockReset();
  });

  it("throws ValidationError when citizen has no linked profile", async () => {
    findUniqueMock.mockResolvedValueOnce(null);

    await expect(resolveRequiredCitizenPatientId(CITIZEN)).rejects.toBeInstanceOf(
      ValidationError
    );
  });

  it("throws ForbiddenError when citizen passes a foreign patientId", async () => {
    findUniqueMock.mockResolvedValueOnce({ id: "patient-1" });

    await expect(
      resolveRequiredCitizenPatientId(CITIZEN, "patient-2")
    ).rejects.toBeInstanceOf(ForbiddenError);
  });
});
