import { describe, expect, it } from "vitest";
import {
  canTransitionAppointment,
  transitionAppointmentStatus,
} from "@/core/appointments/state-machine";
import { InvalidTransitionError } from "@/core/errors";

describe("Appointment state machine", () => {
  it("supports standard booking to completion lifecycle", () => {
    const confirmed = transitionAppointmentStatus("REQUESTED", "CONFIRMED");
    const inProgress = transitionAppointmentStatus(confirmed, "IN_PROGRESS");
    const completed = transitionAppointmentStatus(inProgress, "COMPLETED", {
      hasConsultation: true,
    });

    expect(completed).toBe("COMPLETED");
  });

  it("rejects completing an appointment without an associated consultation", () => {
    expect(() =>
      transitionAppointmentStatus("IN_PROGRESS", "COMPLETED", {
        hasConsultation: false,
      })
    ).toThrow(InvalidTransitionError);
  });

  it("rejects transitions out of terminal states", () => {
    expect(canTransitionAppointment("COMPLETED", "CANCELLED")).toBe(false);
    expect(canTransitionAppointment("CANCELLED", "CONFIRMED")).toBe(false);
    expect(canTransitionAppointment("NO_SHOW", "RESCHEDULED")).toBe(false);
    expect(() => transitionAppointmentStatus("COMPLETED", "REQUESTED")).toThrow(
      InvalidTransitionError
    );
  });
});
