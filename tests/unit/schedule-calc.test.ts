import { describe, expect, it } from "vitest";
import {
  computeAdherenceSummary,
  computeDailyScheduleSlots,
  computeDueScheduleTimes,
} from "@/core/medications/schedule-calc";
import {
  clinicDateTimeToUtc,
  formatClinicDate,
} from "@/core/time/clinic-clock";

describe("Medication schedule-calc in Asia/Manila (UTC+8)", () => {
  it("converts clinic local date/time to exact UTC and handles midnight rollover", () => {
    const utcNow = new Date("2026-12-10T16:05:00.000Z");
    expect(formatClinicDate(utcNow)).toBe("2026-12-11");

    const scheduledUtc = clinicDateTimeToUtc("2026-12-11", "00:05");
    expect(scheduledUtc.toISOString()).toBe("2026-12-10T16:05:00.000Z");
  });

  it("computes due schedule times within the 5-minute window across midnight", () => {
    const item = {
      scheduleTimes: ["23:58", "00:02", "08:00"],
      startDate: new Date("2026-12-01T00:00:00.000Z"),
      endDate: new Date("2026-12-31T00:00:00.000Z"),
    };

    const now = new Date("2026-12-10T16:02:00.000Z");
    const due = computeDueScheduleTimes(item, now, 5);
    expect(due.map((d) => d.toISOString())).toEqual([
      "2026-12-10T15:58:00.000Z",
      "2026-12-10T16:02:00.000Z",
    ]);
  });

  it("orders daily schedule slots and calculates 7-day/30-day adherence", () => {
    const slots = computeDailyScheduleSlots(
      [
        {
          id: "item-1",
          medicationName: "Losartan",
          dosage: "50mg",
          frequency: "Twice daily",
          scheduleTimes: ["20:00", "08:00"],
          startDate: new Date("2026-12-01T00:00:00.000Z"),
          endDate: null,
        },
      ],
      "2026-12-10"
    );
    expect(slots.map((s) => s.hhmm)).toEqual(["08:00", "20:00"]);

    const now = new Date("2026-12-10T12:00:00.000Z");
    const summary7d = computeAdherenceSummary(
      [
        { status: "TAKEN", scheduledFor: new Date("2026-12-10T00:00:00.000Z") },
        { status: "TAKEN", scheduledFor: new Date("2026-12-09T00:00:00.000Z") },
        { status: "SKIPPED", scheduledFor: new Date("2026-12-08T00:00:00.000Z") },
        { status: "PENDING", scheduledFor: new Date("2026-12-07T00:00:00.000Z") },
        { status: "TAKEN", scheduledFor: new Date("2026-11-20T00:00:00.000Z") },
      ],
      now,
      7
    );
    expect(summary7d.takenCount).toBe(2);
    expect(summary7d.totalCount).toBe(4);
    expect(summary7d.adherenceRate).toBe(50);
  });
});
