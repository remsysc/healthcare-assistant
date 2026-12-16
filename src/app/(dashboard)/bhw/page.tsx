import { FileText, UserPlus, Users } from "lucide-react";
import { redirect } from "next/navigation";
import { BhwAppointmentsPanel } from "@/components/appointments/bhw-appointments-panel";
import { ClinicBoardManager } from "@/components/clinic-board/clinic-board-manager";
import { BhwSearchAndRxPanel } from "@/components/patients/bhw-search-and-rx-panel";
import {
  BhwWalkInPanel,
  type SerializedPatientProfile,
} from "@/components/patients/bhw-walkin-panel";
import { getRoleHomePath } from "@/core/auth/routes";
import { requireSession } from "@/modules/auth/session";
import {
  getBhwDashboardSummary,
  listRecentPatientsForStaff,
} from "@/modules/patients/service";

export const dynamic = "force-dynamic";

export default async function BhwWorkspacePage() {
  const session = await requireSession();
  if (session.user.role !== "BHW") {
    redirect(getRoleHomePath(session.user.role));
  }

  const [
    { patientCount, unclaimedCount, openReferrals, professionals },
    recentPatients,
  ] = await Promise.all([
    getBhwDashboardSummary(session.user),
    listRecentPatientsForStaff(session.user, 25),
  ]);

  const serializedPatients: SerializedPatientProfile[] = recentPatients.map(
    (patient) => ({
      id: patient.id,
      userId: patient.userId,
      patientCode: patient.patientCode,
      fullName: patient.fullName,
      birthDate: patient.birthDate.toISOString(),
      sex: patient.sex,
      phone: patient.phone,
      address: patient.address,
      bloodType: patient.bloodType,
      allergies: patient.allergies,
      chronicConditions: patient.chronicConditions,
      emergencyContactName: patient.emergencyContactName,
      emergencyContactPhone: patient.emergencyContactPhone,
      claimCodeExpiresAt: patient.claimCodeExpiresAt
        ? patient.claimCodeExpiresAt.toISOString()
        : null,
    })
  );

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 border-b border-outline-variant/70 pb-6 sm:flex-row sm:items-end">
        <div className="space-y-1.5">
          <span className="font-label text-xs font-semibold uppercase tracking-[0.14em] text-primary">
            Barangay Health Worker Desk
          </span>
          <h1 className="text-balance font-display text-3xl font-bold tracking-tight text-on-surface">
            Walk-In Desk &amp; Prescription Retrieval
          </h1>
          <p className="text-sm leading-relaxed text-on-surface-variant">
            Look up resident records, export PDF prescriptions, issue 7-day
            claim codes, or register walk-in visits.
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2.5">
          <a
            href="#search-rx"
            className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-outline-variant bg-surface-container-lowest px-4 py-2.5 font-label text-xs font-semibold text-on-surface shadow-xs transition-colors hover:border-primary hover:text-primary"
          >
            <FileText className="h-4 w-4 text-primary" aria-hidden="true" />
            <span>Rx Lookup</span>
          </a>
          <a
            href="#walk-in"
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary-container px-4 py-2.5 font-label text-xs font-semibold text-on-primary shadow-xs transition-colors hover:bg-primary"
          >
            <UserPlus className="h-4 w-4" aria-hidden="true" />
            <span>Register Walk-In</span>
          </a>
        </div>
      </div>

      <section
        aria-label="BHW Desk Metrics"
        className="civic-sheet grid divide-y divide-outline-variant/65 overflow-hidden rounded-2xl sm:grid-cols-3 sm:divide-x sm:divide-y-0"
      >
        <div className="flex items-start justify-between gap-4 p-6 sm:p-7">
          <div className="space-y-2">
            <span className="font-label text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
              Registered Patients
            </span>
            <p className="font-display text-3xl font-bold tracking-tight text-on-surface tabular-nums">
              {patientCount}
            </p>
          </div>
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-fixed text-primary">
            <Users className="h-5 w-5" aria-hidden="true" />
          </div>
        </div>
        <div className="flex items-start justify-between gap-4 p-6 sm:p-7">
          <div className="space-y-2">
            <span className="font-label text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
              Unclaimed Walk-Ins
            </span>
            <p className="font-display text-3xl font-bold tracking-tight text-on-surface tabular-nums">
              {unclaimedCount}
            </p>
          </div>
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-secondary-fixed text-secondary">
            <UserPlus className="h-5 w-5" aria-hidden="true" />
          </div>
        </div>
        <div className="flex items-start justify-between gap-4 p-6 sm:p-7">
          <div className="space-y-2">
            <span className="font-label text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
              Open Referrals
            </span>
            <p className="font-display text-3xl font-bold tracking-tight text-on-surface tabular-nums">
              {openReferrals}
            </p>
          </div>
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-tertiary-fixed text-tertiary">
            <FileText className="h-5 w-5" aria-hidden="true" />
          </div>
        </div>
      </section>

      <BhwSearchAndRxPanel />

      <BhwAppointmentsPanel
        patients={serializedPatients.map((p) => ({
          id: p.id,
          patientCode: p.patientCode,
          fullName: p.fullName,
        }))}
        professionals={professionals}
      />

      <BhwWalkInPanel initialPatients={serializedPatients} />
      <ClinicBoardManager />
    </div>
  );
}
