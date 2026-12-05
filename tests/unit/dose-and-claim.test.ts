import { describe, expect, it } from "vitest";
import { ConflictError, InvalidTransitionError, ValidationError } from "@/core/errors";
import { transitionDoseStatus } from "@/core/medications/dose-machine";
import {
  buildDoseNotificationIdempotencyKey,
  calculateAdherenceRate,
} from "@/core/medications/idempotency";
import {
  assertCanIssueClaimCode,
  assertPatientClaimable,
  CLAIM_CODE_ALPHABET,
  CLAIM_CODE_LENGTH,
  CLAIM_CODE_TTL_MS,
  computeClaimCodeExpiry,
  getClaimState,
  isValidClaimCode,
  normalizeClaimCode,
} from "@/core/patients/claim-policy";
import { generateClaimCode } from "@/modules/patients/code-generator";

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

  it("derives ClaimState across UNCLAIMED, CLAIM_CODE_ACTIVE, CLAIMED, and expired states", () => {
    expect(
      getClaimState(
        { userId: null, claimCodeHash: null, claimCodeExpiresAt: null },
        now
      )
    ).toBe("UNCLAIMED");

    expect(
      getClaimState(
        {
          userId: null,
          claimCodeHash: "hash",
          claimCodeExpiresAt: new Date("2026-12-03T08:00:00.000Z"),
        },
        now
      )
    ).toBe("CLAIM_CODE_ACTIVE");

    expect(
      getClaimState(
        {
          userId: null,
          claimCodeHash: "hash",
          claimCodeExpiresAt: new Date("2026-12-01T08:00:00.000Z"),
        },
        now
      )
    ).toBe("UNCLAIMED");

    expect(
      getClaimState(
        { userId: "user-1", claimCodeHash: null, claimCodeExpiresAt: null },
        now
      )
    ).toBe("CLAIMED");
  });

  it("computes 7-day expiry, normalizes claim codes, and guards reissuance", () => {
    const expiry = computeClaimCodeExpiry(now);
    expect(expiry.getTime() - now.getTime()).toBe(CLAIM_CODE_TTL_MS);

    expect(normalizeClaimCode(" abcd-ef23 ")).toBe("ABCDEF23");
    expect(isValidClaimCode("abcd-ef23")).toBe(true);
    expect(isValidClaimCode("abc")).toBe(false);

    expect(() => assertCanIssueClaimCode({ userId: null })).not.toThrow();
    expect(() => assertCanIssueClaimCode({ userId: "user-1" })).toThrow(ConflictError);

    expect(CLAIM_CODE_ALPHABET).toHaveLength(32);
    const generated = generateClaimCode();
    expect(generated).toHaveLength(CLAIM_CODE_LENGTH);
    for (const char of generated) {
      expect(CLAIM_CODE_ALPHABET).toContain(char);
    }
  });
});
