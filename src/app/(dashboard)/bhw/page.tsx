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
import { db } from "@/lib/db";
import { requireSession } from "@/modules/auth/session";
import { listRecentPatientsForStaff } from "@/modules/patients/service";

export const dynamic = "force-dynamic";

export default async function BhwWorkspacePage() {
  const session = await requireSession();
  if (session.user.role !== "BHW") {
    redirect(getRoleHomePath(session.user.role));
  }

  const [
    patientCount,
    unclaimedCount,
    openReferrals,
    recentPatients,
    professionals,
  ] = await Promise.all([
    db.patientProfile.count(),
    db.patientProfile.count({ where: { userId: null } }),
    db.referral.count({ where: { status: "OPEN" } }),
    listRecentPatientsForStaff(session.user, 25),
    db.user.findMany({
      where: { role: "PROFESSIONAL", status: "ACTIVE" },
      select: { id: true, fullName: true },
      orderBy: { fullName: "asc" },
    }),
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
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <span className="font-label text-xs font-semibold uppercase tracking-wider text-primary-container">
            Barangay Health Worker
          </span>
          <h1 className="mt-1 font-display text-2xl font-bold text-on-surface">
            Walk-In Desk &amp; Prescription Retrieval
          </h1>
          <p className="mt-1 text-sm text-on-surface-variant">
            Look up resident records, export PDF prescriptions, issue 7-day claim codes, or register walk-in visits.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <a
            href="#search-rx"
            className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-outline-variant/80 bg-surface-container-lowest px-4 py-2.5 font-label text-xs font-semibold text-on-surface shadow-xs transition-colors hover:bg-surface-container-low"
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
        className="grid gap-4 sm:grid-cols-3"
      >
        <div className="rounded-2xl border border-outline-variant/60 bg-surface-container-lowest p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="font-label text-xs font-semibold text-on-surface-variant">
              Registered Patients
            </span>
            <Users className="h-4 w-4 text-primary" aria-hidden="true" />
          </div>
          <p className="mt-2 font-display text-2xl font-bold text-on-surface tabular-nums">
            {patientCount}
          </p>
        </div>
        <div className="rounded-2xl border border-outline-variant/60 bg-surface-container-lowest p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="font-label text-xs font-semibold text-on-surface-variant">
              Unclaimed Walk-Ins
            </span>
            <UserPlus className="h-4 w-4 text-secondary" aria-hidden="true" />
          </div>
          <p className="mt-2 font-display text-2xl font-bold text-on-surface tabular-nums">
            {unclaimedCount}
          </p>
        </div>
        <div className="rounded-2xl border border-outline-variant/60 bg-surface-container-lowest p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="font-label text-xs font-semibold text-on-surface-variant">
              Open Referrals
            </span>
            <FileText className="h-4 w-4 text-tertiary" aria-hidden="true" />
          </div>
          <p className="mt-2 font-display text-2xl font-bold text-on-surface tabular-nums">
            {openReferrals}
          </p>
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
