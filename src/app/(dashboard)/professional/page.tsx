import { BookOpenCheck, Stethoscope } from "lucide-react";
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
    <div className="space-y-4">
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex items-center gap-2.5">
          <Stethoscope className="h-5 w-5 text-teal-700" aria-hidden="true" />
          <h1 className="text-lg font-bold text-slate-900">Healthcare Professional workspace</h1>
        </div>
        <p className="mt-1 text-sm text-slate-600">
          Availability slots, clinical consultations, vitals entry, and e-prescription issuance.
        </p>

        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
            <p className="text-[11px] font-semibold uppercase text-slate-600">Open slots</p>
            <p className="mt-1 text-xl font-bold text-slate-900">{openSlots}</p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
            <p className="text-[11px] font-semibold uppercase text-slate-600">Active prescriptions</p>
            <p className="mt-1 text-xl font-bold text-slate-900">{activePrescriptions}</p>
          </div>
          <Link
            href="/resources"
            className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 transition hover:border-teal-600 hover:bg-teal-50/40 focus-visible:outline-2 focus-visible:outline-teal-700"
          >
            <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase text-slate-700">
              <BookOpenCheck className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
              <span>Emergency guides</span>
            </div>
            <p className="mt-1 text-xs font-medium text-slate-800">
              View and author First Aid, CPR, and emergency guides.
            </p>
          </Link>
        </div>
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
