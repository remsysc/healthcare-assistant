import {
  ArrowRight,
  BellRing,
  BookOpenCheck,
  CalendarClock,
  FileText,
  LogIn,
  ShieldCheck,
  Stethoscope,
  UserCheck,
  UserPlus,
  Users,
} from "lucide-react";
import Link from "next/link";
import { LogoutButton } from "@/components/auth/logout-button";
import { getRoleHomePath } from "@/core/auth/routes";
import { getOptionalSession } from "@/modules/auth/session";

export const dynamic = "force-dynamic";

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

export default async function HomePage() {
  const session = await getOptionalSession();

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900">
              Barangay HealthCare Assistant
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              {session
                ? `Signed in as ${session.user.fullName} (${session.user.role}).`
                : "Sign in to access your role workspace or create a citizen account."}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {session ? (
              <>
                <Link
                  href={getRoleHomePath(session.user.role)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-teal-800"
                >
                  <span>Open workspace</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
                <LogoutButton />
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-teal-800"
                >
                  <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Sign in</span>
                </Link>
                <Link
                  href="/register"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 transition hover:bg-slate-100"
                >
                  <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Register</span>
                </Link>
              </>
            )}
          </div>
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
