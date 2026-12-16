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
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-outline-variant/75 pb-5 sm:flex-row sm:items-end">
        <div>
          <span className="font-label text-xs font-bold uppercase tracking-[0.16em] text-primary">
            Clinician Workspace
          </span>
          <h1 className="mt-1.5 text-balance font-display text-3xl font-semibold text-on-surface">
            Consultation, Clinical Vitals &amp; E-Prescription
          </h1>
          <p className="mt-1 text-sm text-on-surface-variant">
            Manage availability slots, transition patient queues, record vitals,
            and issue digital prescriptions.
          </p>
        </div>
        <div className="inline-flex items-center gap-2 self-start rounded-full border border-tertiary/25 bg-tertiary-fixed px-4 py-2 font-label text-xs font-bold text-on-tertiary-fixed">
          <span
            className="h-2 w-2 rounded-full bg-tertiary"
            aria-hidden="true"
          />
          <span>{session.user.fullName} &bull; On Duty</span>
        </div>
      </div>

      <section
        aria-label="Clinical Workspace Metrics"
        className="civic-sheet grid divide-y divide-outline-variant/70 overflow-hidden rounded-2xl sm:grid-cols-3 sm:divide-x sm:divide-y-0"
      >
        <div className="border-t-2 border-t-primary p-5">
          <div className="flex items-center justify-between">
            <span className="font-label text-xs font-bold uppercase tracking-wider text-on-surface-variant">
              Open Slots
            </span>
            <CalendarClock
              className="h-4 w-4 text-primary"
              aria-hidden="true"
            />
          </div>
          <p className="mt-2 font-mono text-3xl font-semibold text-on-surface tabular-nums">
            {openSlots}
          </p>
        </div>

        <div className="border-t-2 border-t-secondary p-5">
          <div className="flex items-center justify-between">
            <span className="font-label text-xs font-bold uppercase tracking-wider text-on-surface-variant">
              Active Prescriptions
            </span>
            <FileText className="h-4 w-4 text-secondary" aria-hidden="true" />
          </div>
          <p className="mt-2 font-mono text-3xl font-semibold text-on-surface tabular-nums">
            {activePrescriptions}
          </p>
        </div>

        <div className="border-t-2 border-t-tertiary p-5">
          <div className="flex items-center justify-between">
            <span className="font-label text-xs font-bold uppercase tracking-wider text-on-surface-variant">
              Active Queue
            </span>
            <Users className="h-4 w-4 text-tertiary" aria-hidden="true" />
          </div>
          <p className="mt-2 font-mono text-3xl font-semibold text-on-surface tabular-nums">
            {activeQueueCount}
          </p>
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
