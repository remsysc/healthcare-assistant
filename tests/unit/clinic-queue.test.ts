import { describe, expect, it } from "vitest";
import {
  generateSessionWindows,
  sortClinicQueue,
  type QueueSortableAppointment,
} from "@/core/appointments/queue";
import { ValidationError } from "@/core/errors";

describe("Clinic queue ordering and session block generation", () => {
  it("orders IN_PROGRESS first, then URGENT, PRIORITY, NORMAL, then arrivedAt, then scheduledAt", () => {
    const items: Array<QueueSortableAppointment & { id: string }> = [
      {
        id: "normal-not-arrived",
        status: "CONFIRMED",
        priority: "NORMAL",
        arrivedAt: null,
        scheduledAt: "2026-12-20T01:00:00.000Z",
        queueNumber: 1,
      },
      {
        id: "normal-arrived",
        status: "CONFIRMED",
        priority: "NORMAL",
        arrivedAt: "2026-12-20T01:05:00.000Z",
        scheduledAt: "2026-12-20T02:00:00.000Z",
        queueNumber: 2,
      },
      {
        id: "priority-arrived",
        status: "REQUESTED",
        priority: "PRIORITY",
        arrivedAt: "2026-12-20T01:10:00.000Z",
        scheduledAt: "2026-12-20T02:30:00.000Z",
        queueNumber: 3,
      },
      {
        id: "urgent-not-arrived",
        status: "CONFIRMED",
        priority: "URGENT",
        arrivedAt: null,
        scheduledAt: "2026-12-20T03:00:00.000Z",
        queueNumber: 4,
      },
      {
        id: "in-progress-normal",
        status: "IN_PROGRESS",
        priority: "NORMAL",
        arrivedAt: "2026-12-20T00:50:00.000Z",
        scheduledAt: "2026-12-20T01:00:00.000Z",
        queueNumber: 5,
      },
    ];

    const sorted = sortClinicQueue(items).map((i) => i.id);
    expect(sorted).toEqual([
      "in-progress-normal",
      "urgent-not-arrived",
      "priority-arrived",
      "normal-arrived",
      "normal-not-arrived",
    ]);
  });

  it("splits shift windows by blockMinutes and repeats across days", () => {
    const windows = generateSessionWindows({
      startTime: new Date("2026-12-20T00:00:00.000Z"),
      endTime: new Date("2026-12-20T01:30:00.000Z"),
      blockMinutes: 30,
      repeatDays: 2,
    });

    expect(windows).toHaveLength(6);
    expect(windows[0]?.startTime.toISOString()).toBe("2026-12-20T00:00:00.000Z");
    expect(windows[0]?.endTime.toISOString()).toBe("2026-12-20T00:30:00.000Z");
    expect(windows[3]?.startTime.toISOString()).toBe("2026-12-21T00:00:00.000Z");
    expect(windows[5]?.endTime.toISOString()).toBe("2026-12-21T01:30:00.000Z");
  });

  it("rejects blockMinutes larger than shift duration", () => {
    expect(() =>
      generateSessionWindows({
        startTime: new Date("2026-12-20T00:00:00.000Z"),
        endTime: new Date("2026-12-20T00:20:00.000Z"),
        blockMinutes: 30,
      })
    ).toThrow(ValidationError);
  });
});
