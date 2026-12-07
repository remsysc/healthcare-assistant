import { AlertTriangle, HeartPulse, ShieldAlert, UserCheck } from "lucide-react";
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
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <span className="font-label text-xs font-semibold uppercase tracking-wider text-primary-container">
            Daily Care &bull; Resident Portal
          </span>
          <h1 className="mt-1 font-display text-2xl font-bold text-on-surface">
            Welcome, {session.user.fullName}
          </h1>
          <p className="mt-1 text-sm text-on-surface-variant">
            Track your daily medication doses, active barangay prescriptions, and clinic visits.
          </p>
        </div>
        {patientProfile ? (
          <div className="inline-flex items-center gap-2 self-start rounded-full border border-outline-variant/60 bg-surface-container-lowest px-3.5 py-2 font-label text-xs font-semibold text-on-surface shadow-xs tabular-nums">
            <UserCheck className="h-4 w-4 text-primary" aria-hidden="true" />
            <span>ID: {patientProfile.patientCode}</span>
          </div>
        ) : null}
      </div>

      {patientProfile ? (
        <>
          {patientProfile.allergies.length > 0 ? (
            <section
              aria-label="Clinical Allergy Alert"
              className="flex items-center gap-3.5 rounded-2xl border border-error/25 bg-error-container/70 px-5 py-4 text-on-error-container"
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-error text-on-error">
                <AlertTriangle className="h-5 w-5" aria-hidden="true" />
              </div>
              <p className="font-label text-sm font-semibold">
                Allergies: {patientProfile.allergies.join(", ")}
                {patientProfile.chronicConditions.length > 0
                  ? ` • Conditions: ${patientProfile.chronicConditions.join(", ")}`
                  : ""}
                {patientProfile.bloodType
                  ? ` • Blood Type: ${patientProfile.bloodType}`
                  : ""}
              </p>
            </section>
          ) : null}

          <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-12">
            <div className="xl:col-span-7">
              <CitizenMedicationSchedule userId={session.user.userId} />
            </div>
            <div className="xl:col-span-5">
              <CitizenPrescriptionsPanel userId={session.user.userId} />
            </div>
          </div>

          <CitizenAppointmentsPanel />

          <section className="rounded-2xl border border-outline-variant/60 bg-surface-container-lowest p-6 shadow-xs space-y-5">
            <div className="flex items-center gap-3 border-b border-outline-variant/50 pb-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-fixed/60 text-primary">
                <ShieldAlert className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h2 className="font-display text-lg font-bold text-on-surface">
                  Clinical Profile &amp; Emergency Contact
                </h2>
                <p className="text-xs text-on-surface-variant">
                  Verified barangay patient record details
                </p>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-outline-variant/50 bg-surface-container-low/60 p-4">
                <p className="font-label text-xs font-semibold uppercase text-on-surface-variant">
                  Blood type
                </p>
                <p className="mt-1 text-sm font-bold text-on-surface">
                  {patientProfile.bloodType ?? "Not recorded"}
                </p>
              </div>
              <div className="rounded-xl border border-outline-variant/50 bg-surface-container-low/60 p-4">
                <p className="font-label text-xs font-semibold uppercase text-on-surface-variant">
                  Sex
                </p>
                <p className="mt-1 text-sm font-bold text-on-surface">
                  {patientProfile.sex}
                </p>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-outline-variant/50 bg-surface-container-low/40 p-4">
                <div className="flex items-center gap-1.5 font-label text-xs font-semibold text-on-surface-variant">
                  <HeartPulse className="h-4 w-4 text-primary" aria-hidden="true" />
                  <span>Chronic conditions</span>
                </div>
                <p className="mt-1.5 text-sm font-medium text-on-surface">
                  {patientProfile.chronicConditions.length > 0
                    ? patientProfile.chronicConditions.join(", ")
                    : "None recorded"}
                </p>
              </div>
              <div className="rounded-xl border border-outline-variant/50 bg-surface-container-low/40 p-4">
                <p className="font-label text-xs font-semibold text-on-surface-variant">
                  Emergency contact
                </p>
                <p className="mt-1.5 text-sm font-medium text-on-surface">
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
          </section>
        </>
      ) : (
        <section className="rounded-2xl border border-outline-variant/60 bg-surface-container-lowest p-6 shadow-xs">
          <ClaimProfileForm />
        </section>
      )}
    </div>
  );
}
