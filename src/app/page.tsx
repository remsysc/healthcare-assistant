import {
  BellRing,
  BookOpenCheck,
  CalendarClock,
  FileText,
  ShieldCheck,
  Stethoscope,
  UserCheck,
  Users,
} from "lucide-react";

const ROLE_WORKSPACES = [
  {
    code: "CITIZEN",
    title: "Citizen / Patient",
    summary: "Medication schedule, reminders, appointments, and claimed records",
    icon: UserCheck,
  },
  {
    code: "BHW",
    title: "Barangay Health Worker",
    summary: "Lost prescription search, PDF copies, walk-in registration, and referrals",
    icon: Users,
  },
  {
    code: "PROFESSIONAL",
    title: "Healthcare Professional",
    summary: "Availability slots, clinical vitals, consultations, and e-prescriptions",
    icon: Stethoscope,
  },
  {
    code: "ADMIN",
    title: "System Administrator",
    summary: "User accounts, RBAC policies, system health, and audit logs",
    icon: ShieldCheck,
  },
] as const;

const CORE_FLOWS = [
  {
    code: "Case 1",
    title: "Lost Prescription & Referral",
    icon: FileText,
  },
  {
    code: "Case 2",
    title: "Medication Reminders & Adherence",
    icon: BellRing,
  },
  {
    code: "Case 3",
    title: "First Aid, CPR & Emergency Guides",
    icon: BookOpenCheck,
  },
  {
    code: "Case 4",
    title: "Consultations & Appointments",
    icon: CalendarClock,
  },
  {
    code: "Case 5",
    title: "Access Control & Operations Audit",
    icon: ShieldCheck,
  },
] as const;

export default function HomePage() {
  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900">
              Barangay HealthCare Assistant
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Modular monolith skeleton ready for P0 feature implementation.
            </p>
          </div>
          <a
            href="/api/v1/health"
            className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-teal-800"
          >
            Check Health API
          </a>
        </div>
      </section>

      <section aria-labelledby="roles-heading" className="space-y-3">
        <h2 id="roles-heading" className="text-sm font-semibold uppercase tracking-wide text-slate-700">
          Role Workspaces
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {ROLE_WORKSPACES.map((role) => {
            const Icon = role.icon;
            return (
              <div
                key={role.code}
                className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs"
              >
                <div className="flex items-center gap-2.5">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-teal-700">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <span className="text-xs font-semibold uppercase tracking-wider text-teal-800">
                    {role.code}
                  </span>
                </div>
                <h3 className="mt-3 text-sm font-semibold text-slate-900">
                  {role.title}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  {role.summary}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      <section aria-labelledby="flows-heading" className="space-y-3">
        <h2 id="flows-heading" className="text-sm font-semibold uppercase tracking-wide text-slate-700">
          Core System Flows
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {CORE_FLOWS.map((flow) => {
            const Icon = flow.icon;
            return (
              <div
                key={flow.code}
                className="flex items-center gap-3 rounded-lg border border-slate-200 bg-white p-3.5"
              >
                <Icon className="h-4 w-4 shrink-0 text-teal-700" aria-hidden="true" />
                <div>
                  <p className="text-[11px] font-semibold uppercase text-slate-500">
                    {flow.code}
                  </p>
                  <p className="text-xs font-medium text-slate-900">{flow.title}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
