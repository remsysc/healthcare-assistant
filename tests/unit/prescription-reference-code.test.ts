import { describe, expect, it } from "vitest";
import {
  formatPrescriptionReferenceCode,
  isValidPrescriptionReferenceCode,
  normalizePrescriptionReferenceCode,
} from "@/core/prescriptions/reference-code";

describe("Prescription reference code helpers", () => {
  it("formats 6-digit padded reference codes", () => {
    expect(formatPrescriptionReferenceCode(2026, 1)).toBe("RX-2026-000001");
    expect(formatPrescriptionReferenceCode(2026, 142)).toBe("RX-2026-000142");
  });

  it("normalizes and validates reference codes", () => {
    expect(normalizePrescriptionReferenceCode("  rx-2026-000042 ")).toBe(
      "RX-2026-000042"
    );
    expect(isValidPrescriptionReferenceCode("rx-2026-000042")).toBe(true);
    expect(isValidPrescriptionReferenceCode("RX-2026-0042")).toBe(false);
    expect(isValidPrescriptionReferenceCode("BHC-2026-0001")).toBe(false);
  });
});
