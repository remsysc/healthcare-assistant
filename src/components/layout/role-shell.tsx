import {
  Activity,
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
  badge: string;
  href: string;
  icon: LucideIcon;
  primary?: boolean;
}

const ROLE_MODULES: Record<UserRole, NavModuleItem[]> = {
  CITIZEN: [
    {
      label: "Profile & Record",
      badge: "Home",
      href: "/citizen",
      icon: UserCheck,
      primary: true,
    },
    {
      label: "Medication Schedule",
      badge: "Doses",
      href: "/citizen#schedule",
      icon: BellRing,
    },
    {
      label: "Appointments",
      badge: "Book",
      href: "/citizen#appointments",
      icon: CalendarClock,
    },
    {
      label: "Emergency Guides",
      badge: "Guides",
      href: "/resources",
      icon: BookOpenCheck,
    },
  ],
  BHW: [
    {
      label: "BHW Workspace",
      badge: "Home",
      href: "/bhw",
      icon: Users,
      primary: true,
    },
    {
      label: "Lost Rx & Referrals",
      badge: "Search",
      href: "/bhw#search-rx",
      icon: FileText,
    },
    {
      label: "Appointments",
      badge: "Queue",
      href: "/bhw#appointments",
      icon: CalendarClock,
    },
    {
      label: "Emergency Guides",
      badge: "Guides",
      href: "/resources",
      icon: BookOpenCheck,
    },
  ],
  PROFESSIONAL: [
    {
      label: "Clinical Workspace",
      badge: "Home",
      href: "/professional",
      icon: Stethoscope,
      primary: true,
    },
    {
      label: "Availability Slots",
      badge: "Slots",
      href: "/professional#slots",
      icon: CalendarClock,
    },
    {
      label: "Consultations & Rx",
      badge: "Care",
      href: "/professional#consultations",
      icon: FileText,
    },
    {
      label: "Guide Authoring",
      badge: "Guides",
      href: "/resources",
      icon: BookOpenCheck,
    },
  ],
  ADMIN: [
    {
      label: "Admin Console",
      badge: "Home",
      href: "/admin",
      icon: ShieldCheck,
      primary: true,
    },
    {
      label: "Users & RBAC",
      badge: "Users",
      href: "/admin#users",
      icon: Users,
    },
    {
      label: "System Health",
      badge: "Ops",
      href: "/admin#health",
      icon: Activity,
    },
    {
      label: "Audit & Guides",
      badge: "Audit",
      href: "/admin#audit",
      icon: BookOpenCheck,
    },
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
  const navItems = ROLE_MODULES[user.role];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-center gap-3">
          <Link
            href={getRoleHomePath(user.role)}
            className="inline-flex items-center rounded-full border border-teal-300 bg-teal-50 px-2.5 py-0.5 text-xs font-bold uppercase tracking-wide text-teal-900 focus-visible:outline-2 focus-visible:outline-teal-700"
          >
            {user.role}
          </Link>
          <div>
            <p className="text-sm font-semibold text-slate-900">{user.fullName}</p>
            <p className="text-xs text-slate-700">
              {ROLE_LABELS[user.role]} ({user.email})
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <NotificationBell />
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 transition hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-teal-700"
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
          if (item.primary) {
            return (
              <Link
                key={item.label}
                href={item.href}
                className="flex items-center justify-between rounded-lg border border-teal-700 bg-teal-700 px-3.5 py-2.5 text-white shadow-xs transition hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-teal-700"
              >
                <span className="flex items-center gap-2 text-xs font-semibold">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  <span>{item.label}</span>
                </span>
                <span className="rounded bg-white/20 px-1.5 py-0.5 text-[10px] font-bold uppercase">
                  {item.badge}
                </span>
              </Link>
            );
          }

          return (
            <Link
              key={item.label}
              href={item.href}
              className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-slate-800 transition hover:border-teal-600 hover:bg-teal-50/40 focus-visible:outline-2 focus-visible:outline-teal-700"
            >
              <span className="flex items-center gap-2 text-xs font-semibold">
                <Icon className="h-4 w-4 text-teal-700" aria-hidden="true" />
                <span>{item.label}</span>
              </span>
              <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold uppercase text-slate-700">
                {item.badge}
              </span>
            </Link>
          );
        })}
      </nav>

      <div>{children}</div>
    </div>
  );
}
