import { describe, expect, it } from "vitest";
import {
  canTransitionAppointment,
  planAppointmentTransition,
  transitionAppointmentStatus,
} from "@/core/appointments/state-machine";
import {
  ForbiddenError,
  InvalidTransitionError,
  ValidationError,
} from "@/core/errors";

const CITIZEN = { userId: "cit-1", role: "CITIZEN" as const, status: "ACTIVE" as const };
const BHW = { userId: "bhw-1", role: "BHW" as const, status: "ACTIVE" as const };
const PROF = { userId: "prof-1", role: "PROFESSIONAL" as const, status: "ACTIVE" as const };
const ADMIN = { userId: "adm-1", role: "ADMIN" as const, status: "ACTIVE" as const };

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

describe("planAppointmentTransition", () => {
  const baseTarget = {
    status: "REQUESTED" as const,
    patientUserId: "cit-1",
    slotId: "slot-1",
    hasConsultation: false,
  };

  it("allows owning citizen to cancel or reschedule and flags slot release + notification", () => {
    const cancelPlan = planAppointmentTransition({
      actor: CITIZEN,
      target: baseTarget,
      request: { status: "CANCELLED" },
    });
    expect(cancelPlan).toEqual({
      nextStatus: "CANCELLED",
      statusChanged: true,
      shouldReleaseCurrentSlot: true,
      shouldReserveNewSlot: false,
      shouldNotifyPatient: true,
    });

    const reschedulePlan = planAppointmentTransition({
      actor: CITIZEN,
      target: baseTarget,
      request: { status: "RESCHEDULED", newSlotId: "slot-2" },
    });
    expect(reschedulePlan).toEqual({
      nextStatus: "RESCHEDULED",
      statusChanged: true,
      shouldReleaseCurrentSlot: true,
      shouldReserveNewSlot: true,
      shouldNotifyPatient: true,
    });
  });

  it("rejects citizen foreign ownership, priority/checkIn edits, and non-citizen statuses", () => {
    expect(() =>
      planAppointmentTransition({
        actor: CITIZEN,
        target: { ...baseTarget, patientUserId: "cit-2" },
        request: { status: "CANCELLED" },
      })
    ).toThrow(ForbiddenError);

    expect(() =>
      planAppointmentTransition({
        actor: CITIZEN,
        target: baseTarget,
        request: { status: "CANCELLED", checkIn: true },
      })
    ).toThrow(ForbiddenError);

    expect(() =>
      planAppointmentTransition({
        actor: CITIZEN,
        target: baseTarget,
        request: { status: "CONFIRMED" },
      })
    ).toThrow(ForbiddenError);
  });

  it("enforces BHW, PROFESSIONAL, ADMIN, and deactivated actor permissions", () => {
    expect(() =>
      planAppointmentTransition({
        actor: { ...CITIZEN, status: "DEACTIVATED" },
        target: baseTarget,
        request: { status: "CANCELLED" },
      })
    ).toThrow(ForbiddenError);

    expect(() =>
      planAppointmentTransition({
        actor: ADMIN,
        target: baseTarget,
        request: { status: "CONFIRMED" },
      })
    ).toThrow(ForbiddenError);

    expect(() =>
      planAppointmentTransition({
        actor: BHW,
        target: baseTarget,
        request: { status: "IN_PROGRESS" },
      })
    ).toThrow(ForbiddenError);

    const bhwTriage = planAppointmentTransition({
      actor: BHW,
      target: baseTarget,
      request: { priority: "URGENT", checkIn: true },
    });
    expect(bhwTriage.nextStatus).toBe("REQUESTED");
    expect(bhwTriage.shouldNotifyPatient).toBe(false);

    const profStart = planAppointmentTransition({
      actor: PROF,
      target: baseTarget,
      request: { status: "IN_PROGRESS" },
    });
    expect(profStart.nextStatus).toBe("IN_PROGRESS");
    expect(profStart.shouldNotifyPatient).toBe(false);
  });

  it("requires newSlotId or scheduledAt when rescheduling", () => {
    expect(() =>
      planAppointmentTransition({
        actor: BHW,
        target: baseTarget,
        request: { status: "RESCHEDULED" },
      })
    ).toThrow(ValidationError);
  });
});
