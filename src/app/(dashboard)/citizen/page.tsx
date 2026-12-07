import { AlertTriangle, HeartPulse, UserCheck } from "lucide-react";
import { redirect } from "next/navigation";
import { CitizenAppointmentsPanel } from "@/components/appointments/citizen-appointments-panel";
import { CitizenMedicationSchedule } from "@/components/medications/citizen-medication-schedule";
import { CitizenContactForm } from "@/components/patients/citizen-contact-form";
import { ClaimProfileForm } from "@/components/patients/claim-profile-form";
import { CitizenPrescriptionsPanel } from "@/components/prescriptions/citizen-prescriptions-panel";
import { getRoleHomePath } from "@/core/auth/routes";
import { getCurrentUserWithProfile } from "@/modules/auth/service";
import { requireSession } from "@/modules/auth/session";

export const dynamic = "force-dynamic";

export default async function CitizenWorkspacePage() {
  const session = await requireSession();
  if (session.user.role !== "CITIZEN") {
    redirect(getRoleHomePath(session.user.role));
  }

  const { patientProfile } = await getCurrentUserWithProfile(session.user.userId);

  return (
    <div className="space-y-4">
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex items-center gap-2.5">
          <UserCheck className="h-5 w-5 text-teal-700" aria-hidden="true" />
          <h1 className="text-lg font-bold text-slate-900">Citizen workspace</h1>
        </div>

        {patientProfile ? (
          <div className="mt-4 space-y-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <p className="text-[11px] font-semibold uppercase text-slate-600">Patient code</p>
                <p className="mt-1 font-mono text-sm font-bold text-slate-900">
                  {patientProfile.patientCode}
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <p className="text-[11px] font-semibold uppercase text-slate-600">Blood type</p>
                <p className="mt-1 text-sm font-semibold text-slate-900">
                  {patientProfile.bloodType ?? "Not recorded"}
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <p className="text-[11px] font-semibold uppercase text-slate-600">Sex</p>
                <p className="mt-1 text-sm font-semibold text-slate-900">{patientProfile.sex}</p>
              </div>
            </div>

            {patientProfile.allergies.length > 0 ? (
              <div className="flex items-start gap-2.5 rounded-lg border border-amber-300 bg-amber-50 p-3.5 text-amber-950">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
                <div>
                  <p className="text-xs font-bold uppercase tracking-wide">Recorded allergies</p>
                  <p className="mt-0.5 text-sm font-medium">
                    {patientProfile.allergies.join(", ")}
                  </p>
                </div>
              </div>
            ) : null}

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-lg border border-slate-200 p-3.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                  <HeartPulse className="h-4 w-4 text-teal-700" aria-hidden="true" />
                  <span>Chronic conditions</span>
                </div>
                <p className="mt-1.5 text-sm text-slate-900">
                  {patientProfile.chronicConditions.length > 0
                    ? patientProfile.chronicConditions.join(", ")
                    : "None recorded"}
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 p-3.5">
                <p className="text-xs font-semibold text-slate-700">Emergency contact</p>
                <p className="mt-1.5 text-sm text-slate-900">
                  {patientProfile.emergencyContactName ?? "Not set"}
                  {patientProfile.emergencyContactPhone
                    ? ` (${patientProfile.emergencyContactPhone})`
                    : ""}
                </p>
              </div>
            </div>

            <CitizenContactForm
              patientId={patientProfile.id}
              initialPhone={patientProfile.phone}
              initialAddress={patientProfile.address}
              initialEmergencyContactName={patientProfile.emergencyContactName}
              initialEmergencyContactPhone={patientProfile.emergencyContactPhone}
            />
          </div>
        ) : (
          <ClaimProfileForm />
        )}
      </section>

      {patientProfile ? (
        <>
          <CitizenMedicationSchedule userId={session.user.userId} />
          <CitizenPrescriptionsPanel userId={session.user.userId} />
          <CitizenAppointmentsPanel />
        </>
      ) : null}
    </div>
  );
}
