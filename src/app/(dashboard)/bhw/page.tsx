import { Users } from "lucide-react";
import { redirect } from "next/navigation";
import { BhwAppointmentsPanel } from "@/components/appointments/bhw-appointments-panel";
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
    <div className="space-y-4">
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex items-center gap-2.5">
          <Users className="h-5 w-5 text-teal-700" aria-hidden="true" />
          <h1 className="text-lg font-bold text-slate-900">Barangay Health Worker workspace</h1>
        </div>
        <p className="mt-1 text-sm text-slate-600">
          Walk-in registration, claim codes, clinic queue triage, and patient profile management.
        </p>

        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
            <p className="text-[11px] font-semibold uppercase text-slate-600">Registered patients</p>
            <p className="mt-1 text-xl font-bold text-slate-900">{patientCount}</p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
            <p className="text-[11px] font-semibold uppercase text-slate-600">Unclaimed walk-ins</p>
            <p className="mt-1 text-xl font-bold text-slate-900">{unclaimedCount}</p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
            <p className="text-[11px] font-semibold uppercase text-slate-600">Open referrals</p>
            <p className="mt-1 text-xl font-bold text-slate-900">{openReferrals}</p>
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
    </div>
  );
}
