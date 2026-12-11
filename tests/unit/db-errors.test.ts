import { Prisma } from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import { ConflictError } from "@/core/errors";
import { isUniqueConstraintError, withUniqueConstraintRetry } from "@/lib/db-errors";

function makeP2002(target: string[] | string): Prisma.PrismaClientKnownRequestError {
  return new Prisma.PrismaClientKnownRequestError("Unique constraint failed", {
    code: "P2002",
    clientVersion: "6.19.0",
    meta: { target },
  });
}

describe("isUniqueConstraintError", () => {
  it("matches P2002 errors for array and string targets", () => {
    expect(isUniqueConstraintError(makeP2002(["patientCode"]), "patientCode")).toBe(true);
    expect(isUniqueConstraintError(makeP2002("User_email_key"), "email")).toBe(true);
    expect(isUniqueConstraintError(makeP2002(["email"]), "patientCode")).toBe(false);
    expect(isUniqueConstraintError(new Error("boom"), "email")).toBe(false);
  });
});

describe("withUniqueConstraintRetry", () => {
  it("retries matching P2002 errors and returns once an attempt succeeds", async () => {
    const operation = vi
      .fn<() => Promise<string>>()
      .mockRejectedValueOnce(makeP2002(["patientCode"]))
      .mockRejectedValueOnce(makeP2002(["patientCode"]))
      .mockResolvedValueOnce("BHC-2026-0003");

    const result = await withUniqueConstraintRetry(
      {
        field: "patientCode",
        maxAttempts: 3,
        exhaustedMessage: "Unable to allocate a unique patient code",
      },
      operation
    );

    expect(result).toBe("BHC-2026-0003");
    expect(operation).toHaveBeenCalledTimes(3);
  });

  it("throws ConflictError when retries are exhausted", async () => {
    const operation = vi
      .fn<() => Promise<string>>()
      .mockRejectedValue(makeP2002(["referenceCode"]));

    await expect(
      withUniqueConstraintRetry(
        {
          field: "referenceCode",
          maxAttempts: 3,
          exhaustedMessage: "Unable to allocate a unique prescription reference code",
        },
        operation
      )
    ).rejects.toThrow(ConflictError);

    expect(operation).toHaveBeenCalledTimes(3);
  });

  it("rethrows non-matching P2002 errors immediately without retrying", async () => {
    const emailError = makeP2002(["email"]);
    const operation = vi.fn<() => Promise<string>>().mockRejectedValueOnce(emailError);

    await expect(
      withUniqueConstraintRetry(
        {
          field: "patientCode",
          maxAttempts: 3,
          exhaustedMessage: "Unable to allocate a unique patient code",
        },
        operation
      )
    ).rejects.toBe(emailError);

    expect(operation).toHaveBeenCalledTimes(1);
  });
});
