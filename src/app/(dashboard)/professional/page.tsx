import { CalendarClock, FileText, Users } from "lucide-react";
import { redirect } from "next/navigation";
import { ProfessionalWorkspaceClient } from "@/components/appointments/professional-workspace-client";
import { getRoleHomePath } from "@/core/auth/routes";
import { getProfessionalDashboardMetrics } from "@/modules/appointments/service";
import { requireSession } from "@/modules/auth/session";
import { listRecentPatientsForStaff } from "@/modules/patients/service";

export const dynamic = "force-dynamic";

export default async function ProfessionalWorkspacePage() {
  const session = await requireSession();
  if (session.user.role !== "PROFESSIONAL") {
    redirect(getRoleHomePath(session.user.role));
  }

  const [
    { openSlots, activePrescriptions, activeQueueCount },
    recentPatients,
  ] = await Promise.all([
    getProfessionalDashboardMetrics(session.user),
    listRecentPatientsForStaff(session.user, 25),
  ]);

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 border-b border-outline-variant/70 pb-6 sm:flex-row sm:items-end">
        <div className="space-y-1.5">
          <span className="font-label text-xs font-semibold uppercase tracking-[0.14em] text-primary">
            Clinician Workspace
          </span>
          <h1 className="text-balance font-display text-3xl font-bold tracking-tight text-on-surface">
            Consultation, Clinical Vitals &amp; E-Prescription
          </h1>
          <p className="text-sm leading-relaxed text-on-surface-variant">
            Manage availability slots, transition patient queues, record vitals,
            and issue digital prescriptions.
          </p>
        </div>
        <div className="inline-flex items-center gap-2 self-start rounded-full border border-tertiary/25 bg-tertiary-fixed px-4 py-2 font-label text-xs font-semibold text-on-tertiary-fixed">
          <span
            className="h-2 w-2 rounded-full bg-tertiary"
            aria-hidden="true"
          />
          <span>{session.user.fullName} &bull; On Duty</span>
        </div>
      </div>

      <section
        aria-label="Clinical Workspace Metrics"
        className="civic-sheet grid divide-y divide-outline-variant/65 overflow-hidden rounded-2xl sm:grid-cols-3 sm:divide-x sm:divide-y-0"
      >
        <div className="flex items-start justify-between gap-4 p-6 sm:p-7">
          <div className="space-y-2">
            <span className="font-label text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
              Open Slots
            </span>
            <p className="font-display text-3xl font-bold tracking-tight text-on-surface tabular-nums">
              {openSlots}
            </p>
          </div>
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-fixed text-primary">
            <CalendarClock className="h-5 w-5" aria-hidden="true" />
          </div>
        </div>

        <div className="flex items-start justify-between gap-4 p-6 sm:p-7">
          <div className="space-y-2">
            <span className="font-label text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
              Active Prescriptions
            </span>
            <p className="font-display text-3xl font-bold tracking-tight text-on-surface tabular-nums">
              {activePrescriptions}
            </p>
          </div>
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-secondary-fixed text-secondary">
            <FileText className="h-5 w-5" aria-hidden="true" />
          </div>
        </div>

        <div className="flex items-start justify-between gap-4 p-6 sm:p-7">
          <div className="space-y-2">
            <span className="font-label text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
              Active Queue
            </span>
            <p className="font-display text-3xl font-bold tracking-tight text-on-surface tabular-nums">
              {activeQueueCount}
            </p>
          </div>
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-tertiary-fixed text-tertiary">
            <Users className="h-5 w-5" aria-hidden="true" />
          </div>
        </div>
      </section>

      <ProfessionalWorkspaceClient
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
