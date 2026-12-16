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

  const { patientProfile } = await getCurrentUserWithProfile(
    session.user.userId
  );

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 border-b border-outline-variant/70 pb-6 sm:flex-row sm:items-end">
        <div className="space-y-1.5">
          <span className="font-label text-xs font-semibold uppercase tracking-[0.14em] text-primary">
            Daily Care &bull; Resident Portal
          </span>
          <h1 className="text-balance font-display text-3xl font-bold tracking-tight text-on-surface">
            Welcome, {session.user.fullName}
          </h1>
          <p className="mt-1 text-sm text-on-surface-variant">
            Track your daily medication doses, active barangay prescriptions,
            and clinic visits.
          </p>
        </div>
        {patientProfile ? (
          <div className="inline-flex items-center gap-2 self-start rounded-full border border-outline-variant bg-surface-container-lowest px-4 py-2 font-mono text-xs font-semibold text-on-surface shadow-xs tabular-nums">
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
              className="flex items-center gap-3.5 rounded-2xl border border-error/30 border-l-4 border-l-error bg-error-container/80 px-5 py-4 text-on-error-container"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-error text-on-error">
                <AlertTriangle className="h-5 w-5" aria-hidden="true" />
              </div>
              <p className="font-label text-sm font-bold leading-snug">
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

          <section
            id="profile"
            className="civic-sheet overflow-hidden rounded-2xl"
          >
            <div className="flex items-center gap-3.5 border-b border-outline-variant/70 bg-surface-container-low/50 px-6 py-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-fixed text-primary">
                <ShieldAlert className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h2 className="font-display text-xl font-semibold text-on-surface">
                  Clinical Profile &amp; Emergency Contact
                </h2>
                <p className="text-xs text-on-surface-variant">
                  Verified Barangay San Isidro patient record details
                </p>
              </div>
            </div>

            <div className="space-y-6 p-6">
              <dl className="grid divide-y divide-outline-variant/60 rounded-xl border border-outline-variant/65 bg-surface-container-low/55 sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x">
                <div className="p-4">
                  <dt className="font-label text-xs font-bold uppercase tracking-wider text-outline">
                    Blood type
                  </dt>
                  <dd className="mt-1.5 font-mono text-base font-semibold text-on-surface">
                    {patientProfile.bloodType ?? "Not recorded"}
                  </dd>
                </div>
                <div className="p-4">
                  <dt className="font-label text-xs font-bold uppercase tracking-wider text-outline">
                    Sex
                  </dt>
                  <dd className="mt-1.5 text-sm font-bold text-on-surface">
                    {patientProfile.sex}
                  </dd>
                </div>
                <div className="p-4">
                  <dt className="flex items-center gap-1.5 font-label text-xs font-bold uppercase tracking-wider text-outline">
                    <HeartPulse
                      className="h-3.5 w-3.5 text-primary"
                      aria-hidden="true"
                    />
                    <span>Chronic conditions</span>
                  </dt>
                  <dd className="mt-1.5 text-sm font-bold text-on-surface">
                    {patientProfile.chronicConditions.length > 0
                      ? patientProfile.chronicConditions.join(", ")
                      : "None recorded"}
                  </dd>
                </div>
                <div className="p-4">
                  <dt className="font-label text-xs font-bold uppercase tracking-wider text-outline">
                    Emergency contact
                  </dt>
                  <dd className="mt-1.5 text-sm font-bold text-on-surface">
                    {patientProfile.emergencyContactName ?? "Not set"}
                    {patientProfile.emergencyContactPhone
                      ? ` (${patientProfile.emergencyContactPhone})`
                      : ""}
                  </dd>
                </div>
              </dl>

              <CitizenContactForm
                patientId={patientProfile.id}
                initialPhone={patientProfile.phone}
                initialAddress={patientProfile.address}
                initialEmergencyContactName={
                  patientProfile.emergencyContactName
                }
                initialEmergencyContactPhone={
                  patientProfile.emergencyContactPhone
                }
              />
            </div>
          </section>
        </>
      ) : (
        <section className="civic-sheet rounded-2xl p-6">
          <ClaimProfileForm />
        </section>
      )}
    </div>
  );
}
