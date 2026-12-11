import { describe, expect, it } from "vitest";
import { getRoleHomePath } from "@/core/auth/routes";
import { ValidationError } from "@/core/errors";
import { formatPatientCode, isValidPatientCode } from "@/core/patients/patient-code";
import { hashPassword, verifyPassword } from "@/modules/auth/password";

describe("Argon2id password hashing", () => {
  it("hashes and verifies matching passwords with unique per-hash salts", async () => {
    const hashA = await hashPassword("HealthCare123!");
    const hashB = await hashPassword("HealthCare123!");

    expect(hashA).toMatch(/^\$argon2id\$v=19\$m=65536,t=3,p=1\$/);
    expect(hashA).not.toBe(hashB);
    await expect(verifyPassword("HealthCare123!", hashA)).resolves.toBe(true);
    await expect(verifyPassword("WrongPassword1!", hashA)).resolves.toBe(false);
  });

  it("returns false for malformed or placeholder hashes without throwing", async () => {
    await expect(
      verifyPassword("HealthCare123!", "SEED_PLACEHOLDER_HASH_REPLACE_BEFORE_LOGIN")
    ).resolves.toBe(false);
    await expect(verifyPassword("HealthCare123!", "$argon2id$bad")).resolves.toBe(false);
  });
});

describe("Patient code formatting and role routes", () => {
  it("formats and validates BHC-YYYY-NNNN patient codes", () => {
    expect(formatPatientCode(2026, 1)).toBe("BHC-2026-0001");
    expect(formatPatientCode(2026, 10245)).toBe("BHC-2026-10245");
    expect(isValidPatientCode("BHC-2026-0001")).toBe(true);
    expect(isValidPatientCode("BHC-26-001")).toBe(false);
    expect(() => formatPatientCode(2026, 0)).toThrow(ValidationError);
  });

  it("maps each role to its dedicated workspace path", () => {
    expect(getRoleHomePath("CITIZEN")).toBe("/citizen");
    expect(getRoleHomePath("BHW")).toBe("/bhw");
    expect(getRoleHomePath("PROFESSIONAL")).toBe("/professional");
    expect(getRoleHomePath("ADMIN")).toBe("/admin");
  });
});
