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

  it("supports flexible walk-in start, revert from IN_PROGRESS, and NO_SHOW reinstatement", () => {
    expect(transitionAppointmentStatus("REQUESTED", "IN_PROGRESS")).toBe("IN_PROGRESS");
    expect(transitionAppointmentStatus("IN_PROGRESS", "CONFIRMED")).toBe("CONFIRMED");
    expect(transitionAppointmentStatus("IN_PROGRESS", "CANCELLED")).toBe("CANCELLED");
    expect(transitionAppointmentStatus("NO_SHOW", "CONFIRMED")).toBe("CONFIRMED");
    expect(transitionAppointmentStatus("NO_SHOW", "RESCHEDULED")).toBe("RESCHEDULED");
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
    expect(() => transitionAppointmentStatus("COMPLETED", "REQUESTED")).toThrow(
      InvalidTransitionError
    );
  });
});
