import { describe, expect, it } from "vitest";
import {
  clinicDateTimeToUtc,
  formatClinicDate,
  formatClinicDateTime,
  formatClinicTime,
  getClinicDayBoundsUtc,
  getClinicOpenStatus,
} from "@/core/time/clinic-clock";

describe("clinic-clock (Asia/Manila)", () => {
  it("keeps 07:30 AM and 08:30 AM Manila on the same clinic day across UTC midnight", () => {
    const manila730am = new Date("2026-12-09T23:30:00.000Z");
    const manila830am = new Date("2026-12-10T00:30:00.000Z");

    expect(formatClinicDate(manila730am)).toBe("2026-12-10");
    expect(formatClinicDate(manila830am)).toBe("2026-12-10");

    const boundsA = getClinicDayBoundsUtc(manila730am);
    const boundsB = getClinicDayBoundsUtc(manila830am);
    expect(boundsA.start.toISOString()).toBe("2026-12-09T16:00:00.000Z");
    expect(boundsA.end.toISOString()).toBe("2026-12-10T16:00:00.000Z");
    expect(boundsA.start.getTime()).toBe(boundsB.start.getTime());
    expect(boundsA.end.getTime()).toBe(boundsB.end.getTime());
  });

  it("formats Manila time and date-time deterministically", () => {
    const midnightManila = clinicDateTimeToUtc("2026-12-10", "00:05");
    const afternoonManila = clinicDateTimeToUtc("2026-12-10", "14:30");

    expect(formatClinicTime(midnightManila)).toBe("12:05 AM");
    expect(formatClinicTime(afternoonManila)).toBe("02:30 PM");
    expect(formatClinicDateTime(afternoonManila)).toBe("2026-12-10 02:30 PM PHT");
  });

  it("computes clinic open status for Mon-Sat 08:00-17:00 Manila", () => {
    expect(getClinicOpenStatus(clinicDateTimeToUtc("2026-12-10", "08:00"))).toEqual({
      isOpen: true,
      label: "Open Now",
    });
    expect(getClinicOpenStatus(clinicDateTimeToUtc("2026-12-10", "07:59"))).toEqual({
      isOpen: false,
      label: "Closed",
    });
    expect(getClinicOpenStatus(clinicDateTimeToUtc("2026-12-10", "17:00"))).toEqual({
      isOpen: false,
      label: "Closed",
    });
    expect(getClinicOpenStatus(clinicDateTimeToUtc("2026-12-12", "10:00"))).toEqual({
      isOpen: true,
      label: "Open Now",
    });
    expect(getClinicOpenStatus(clinicDateTimeToUtc("2026-12-13", "10:00"))).toEqual({
      isOpen: false,
      label: "Closed",
    });
  });
});
