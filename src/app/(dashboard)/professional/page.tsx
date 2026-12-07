import { BookOpenCheck, CalendarClock, FileText, Stethoscope } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ProfessionalSlotsAndAppointments } from "@/components/appointments/professional-slots-and-appointments";
import { ProfessionalConsultationPanel } from "@/components/consultations/professional-consultation-panel";
import { getRoleHomePath } from "@/core/auth/routes";
import { db } from "@/lib/db";
import { requireSession } from "@/modules/auth/session";
import { listRecentPatientsForStaff } from "@/modules/patients/service";

export const dynamic = "force-dynamic";

export default async function ProfessionalWorkspacePage() {
  const session = await requireSession();
  if (session.user.role !== "PROFESSIONAL") {
    redirect(getRoleHomePath(session.user.role));
  }

  const [openSlots, activePrescriptions, recentPatients] = await Promise.all([
    db.availabilitySlot.count({
      where: { professionalId: session.user.userId, isBooked: false },
    }),
    db.prescription.count({
      where: { professionalId: session.user.userId, status: "ACTIVE" },
    }),
    listRecentPatientsForStaff(session.user, 25),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <span className="font-label text-xs font-semibold uppercase tracking-wider text-primary-container">
            Clinician Workspace
          </span>
          <h1 className="mt-1 font-display text-2xl font-bold text-on-surface">
            Consultation, Clinical Vitals &amp; E-Prescription
          </h1>
          <p className="mt-1 text-sm text-on-surface-variant">
            Manage availability slots, transition patient queues, record vitals, and issue digital prescriptions.
          </p>
        </div>
        <div className="inline-flex items-center gap-2 self-start rounded-full border border-secondary-fixed-dim bg-secondary-fixed/70 px-3.5 py-2 font-label text-xs font-semibold text-on-secondary-fixed">
          <span className="h-2 w-2 rounded-full bg-tertiary" />
          <span>{session.user.fullName} &bull; On Duty</span>
        </div>
      </div>

      <section
        aria-label="Clinical Workspace Metrics"
        className="grid gap-4 sm:grid-cols-3"
      >
        <div className="rounded-2xl border border-outline-variant/60 bg-surface-container-lowest p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="font-label text-xs font-semibold text-on-surface-variant">
              Open Slots
            </span>
            <CalendarClock className="h-4 w-4 text-primary" aria-hidden="true" />
          </div>
          <p className="mt-2 font-display text-2xl font-bold text-on-surface tabular-nums">
            {openSlots}
          </p>
        </div>

        <div className="rounded-2xl border border-outline-variant/60 bg-surface-container-lowest p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="font-label text-xs font-semibold text-on-surface-variant">
              Active Prescriptions
            </span>
            <FileText className="h-4 w-4 text-secondary" aria-hidden="true" />
          </div>
          <p className="mt-2 font-display text-2xl font-bold text-on-surface tabular-nums">
            {activePrescriptions}
          </p>
        </div>

        <Link
          href="/resources"
          className="group rounded-2xl border border-outline-variant/60 bg-surface-container-lowest p-5 shadow-xs transition-colors hover:border-primary-container"
        >
          <div className="flex items-center justify-between">
            <span className="font-label text-xs font-semibold text-on-surface-variant group-hover:text-primary">
              Clinical &amp; Emergency Guides
            </span>
            <BookOpenCheck className="h-4 w-4 text-tertiary" aria-hidden="true" />
          </div>
          <p className="mt-2 flex items-center gap-1.5 text-xs font-medium text-on-surface">
            <Stethoscope className="h-4 w-4 text-primary" aria-hidden="true" />
            <span>View and author First Aid, CPR, and emergency guides.</span>
          </p>
        </Link>
      </section>

      <ProfessionalSlotsAndAppointments />

      <ProfessionalConsultationPanel
        patients={recentPatients.map((p) => ({
          id: p.id,
          patientCode: p.patientCode,
          fullName: p.fullName,
          allergies: p.allergies,
          chronicConditions: p.chronicConditions,
        }))}
      />
    </div>
  );
}
