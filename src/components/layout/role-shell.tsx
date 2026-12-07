import {
  BellRing,
  BookOpenCheck,
  CalendarClock,
  FileText,
  Home,
  ShieldCheck,
  Stethoscope,
  UserCheck,
  Users,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import type { UserRole } from "@/core/auth/rbac";
import { getRoleHomePath } from "@/core/auth/routes";
import { LogoutButton } from "@/components/auth/logout-button";
import { NotificationBell } from "@/components/layout/notification-bell";
import type { SessionUser } from "@/modules/auth/session";

interface NavModuleItem {
  label: string;
  sprint: string;
  icon: LucideIcon;
  active?: boolean;
}

const ROLE_MODULES: Record<UserRole, NavModuleItem[]> = {
  CITIZEN: [
    { label: "Profile & Record", sprint: "Active", icon: UserCheck, active: true },
    { label: "Medication Schedule", sprint: "Week 6", icon: BellRing },
    { label: "Appointments", sprint: "Week 4", icon: CalendarClock },
    { label: "Emergency Guides", sprint: "Week 7", icon: BookOpenCheck },
  ],
  BHW: [
    { label: "BHW Workspace", sprint: "Active", icon: Users, active: true },
    { label: "Walk-In & Claim Code", sprint: "Active", icon: UserCheck },
    { label: "Lost Rx & PDF", sprint: "Week 3", icon: FileText },
    { label: "Emergency Guides", sprint: "Week 7", icon: BookOpenCheck },
  ],
  PROFESSIONAL: [
    { label: "Clinical Workspace", sprint: "Active", icon: Stethoscope, active: true },
    { label: "Availability Slots", sprint: "Week 4", icon: CalendarClock },
    { label: "Consultations & Rx", sprint: "Week 5", icon: FileText },
    { label: "Guide Authoring", sprint: "Week 7", icon: BookOpenCheck },
  ],
  ADMIN: [
    { label: "Admin Console", sprint: "Active", icon: ShieldCheck, active: true },
    { label: "Users & RBAC", sprint: "Week 8", icon: Users },
    { label: "Audit & Health", sprint: "Week 8", icon: FileText },
    { label: "Guide Authoring", sprint: "Week 7", icon: BookOpenCheck },
  ],
};

const ROLE_LABELS: Record<UserRole, string> = {
  CITIZEN: "Citizen / Patient",
  BHW: "Barangay Health Worker",
  PROFESSIONAL: "Healthcare Professional",
  ADMIN: "System Administrator",
};

export function RoleShell({
  user,
  children,
}: {
  user: SessionUser;
  children: ReactNode;
}) {
  const homePath = getRoleHomePath(user.role);
  const navItems = ROLE_MODULES[user.role];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center rounded-full border border-teal-300 bg-teal-50 px-2.5 py-0.5 text-xs font-bold uppercase tracking-wide text-teal-900">
            {user.role}
          </span>
          <div>
            <p className="text-sm font-semibold text-slate-900">{user.fullName}</p>
            <p className="text-xs text-slate-600">
              {ROLE_LABELS[user.role]} ({user.email})
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <NotificationBell />
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 transition hover:bg-slate-100"
          >
            <Home className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Overview</span>
          </Link>
          <LogoutButton />
        </div>
      </div>

      <nav aria-label="Role modules" className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
        {navItems.map((item) => {
          const Icon = item.icon;
          if (item.active) {
            return (
              <Link
                key={item.label}
                href={homePath}
                className="flex items-center justify-between rounded-lg border border-teal-700 bg-teal-700 px-3.5 py-2.5 text-white shadow-xs"
              >
                <span className="flex items-center gap-2 text-xs font-semibold">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  <span>{item.label}</span>
                </span>
                <span className="rounded bg-white/20 px-1.5 py-0.5 text-[10px] font-bold uppercase">
                  {item.sprint}
                </span>
              </Link>
            );
          }

          return (
            <div
              key={item.label}
              className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-slate-700"
            >
              <span className="flex items-center gap-2 text-xs font-medium">
                <Icon className="h-4 w-4 text-slate-500" aria-hidden="true" />
                <span>{item.label}</span>
              </span>
              <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                {item.sprint}
              </span>
            </div>
          );
        })}
      </nav>

      <div>{children}</div>
    </div>
  );
}
