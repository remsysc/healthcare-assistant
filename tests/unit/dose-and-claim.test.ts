import { describe, expect, it } from "vitest";
import { ConflictError, InvalidTransitionError, ValidationError } from "@/core/errors";
import { transitionDoseStatus } from "@/core/medications/dose-machine";
import {
  buildDoseNotificationIdempotencyKey,
  calculateAdherenceRate,
} from "@/core/medications/idempotency";
import { assertPatientClaimable } from "@/core/patients/claim-policy";

describe("Medication dose lifecycle and idempotency", () => {
  const now = new Date("2026-12-02T08:00:00.000Z");

  it("transitions PENDING -> SNOOZED -> TAKEN with timestamps", () => {
    const snoozeUntil = new Date("2026-12-02T08:30:00.000Z");
    const snoozed = transitionDoseStatus("PENDING", "SNOOZED", now, snoozeUntil);
    expect(snoozed.status).toBe("SNOOZED");
    expect(snoozed.actedAt).toBeNull();
    expect(snoozed.snoozeUntil).toEqual(snoozeUntil);

    const taken = transitionDoseStatus("SNOOZED", "TAKEN", snoozeUntil);
    expect(taken.status).toBe("TAKEN");
    expect(taken.actedAt).toEqual(snoozeUntil);
    expect(taken.snoozeUntil).toBeNull();
  });

  it("rejects snoozing with past timestamp and transitions out of TAKEN", () => {
    expect(() =>
      transitionDoseStatus("PENDING", "SNOOZED", now, new Date("2026-12-02T07:59:00.000Z"))
    ).toThrow(ValidationError);

    expect(() => transitionDoseStatus("TAKEN", "SKIPPED", now)).toThrow(
      InvalidTransitionError
    );
  });

  it("builds deterministic notification idempotency keys and calculates adherence", () => {
    expect(buildDoseNotificationIdempotencyKey("dose-1", "IN_APP")).toBe(
      "dose:dose-1:IN_APP:initial"
    );
    expect(
      buildDoseNotificationIdempotencyKey("dose-1", "EMAIL", "2026-12-02T08:30:00.000Z")
    ).toBe("dose:dose-1:EMAIL:snooze:2026-12-02T08:30:00.000Z");

    expect(calculateAdherenceRate(0, 0)).toBe(100);
    expect(calculateAdherenceRate(7, 10)).toBe(70);
  });
});

describe("Walk-in patient claim policy", () => {
  const now = new Date("2026-12-02T08:00:00.000Z");

  it("allows claiming an unclaimed profile with an active non-expired code", () => {
    expect(() =>
      assertPatientClaimable(
        {
          userId: null,
          claimCodeHash: "hashed-code",
          claimCodeExpiresAt: new Date("2026-12-03T08:00:00.000Z"),
        },
        now
      )
    ).not.toThrow();
  });

  it("rejects already claimed or expired profiles", () => {
    expect(() =>
      assertPatientClaimable(
        {
          userId: "existing-user",
          claimCodeHash: "hashed-code",
          claimCodeExpiresAt: new Date("2026-12-03T08:00:00.000Z"),
        },
        now
      )
    ).toThrow(ConflictError);

    expect(() =>
      assertPatientClaimable(
        {
          userId: null,
          claimCodeHash: "hashed-code",
          claimCodeExpiresAt: new Date("2026-12-01T08:00:00.000Z"),
        },
        now
      )
    ).toThrow(ValidationError);
  });
});
