import {
  Activity,
  BellRing,
  BookOpenCheck,
  CalendarClock,
  CheckCircle2,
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
  href: string;
  icon: LucideIcon;
  primary?: boolean;
}

const ROLE_MODULES: Record<UserRole, NavModuleItem[]> = {
  CITIZEN: [
    {
      label: "Medication Schedule",
      href: "/citizen#schedule",
      icon: BellRing,
      primary: true,
    },
    {
      label: "Appointments",
      href: "/citizen#appointments",
      icon: CalendarClock,
    },
    {
      label: "Prescriptions",
      href: "/citizen#prescriptions",
      icon: FileText,
    },
    {
      label: "Emergency Guides",
      href: "/resources",
      icon: BookOpenCheck,
    },
    {
      label: "Profile & Claim",
      href: "/citizen",
      icon: UserCheck,
    },
  ],
  BHW: [
    {
      label: "Patient & Rx Lookup",
      href: "/bhw#search-rx",
      icon: FileText,
      primary: true,
    },
    {
      label: "Clinic Queue",
      href: "/bhw#appointments",
      icon: CalendarClock,
    },
    {
      label: "Register Walk-In",
      href: "/bhw#walk-in",
      icon: Users,
    },
    {
      label: "Emergency Guides",
      href: "/resources",
      icon: BookOpenCheck,
    },
  ],
  PROFESSIONAL: [
    {
      label: "Consultations & Rx",
      href: "/professional#consultations",
      icon: Stethoscope,
      primary: true,
    },
    {
      label: "Availability & Queue",
      href: "/professional#slots",
      icon: CalendarClock,
    },
    {
      label: "Clinical Guides",
      href: "/resources",
      icon: BookOpenCheck,
    },
  ],
  ADMIN: [
    {
      label: "Operations Overview",
      href: "/admin#health",
      icon: Activity,
      primary: true,
    },
    {
      label: "User & RBAC Accounts",
      href: "/admin#users",
      icon: Users,
    },
    {
      label: "Audit Logs",
      href: "/admin#audit",
      icon: FileText,
    },
    {
      label: "Educational Guides",
      href: "/resources",
      icon: BookOpenCheck,
    },
  ],
};

const ROLE_BADGE_META: Record<
  UserRole,
  { tag: string; subtitle: string; footerText: string; badgeClass: string }
> = {
  CITIZEN: {
    tag: "RESIDENT",
    subtitle: "Citizen / Patient",
    footerText: "Offline Cache Ready",
    badgeClass:
      "bg-secondary-fixed/80 text-on-secondary-fixed border border-secondary-fixed-dim",
  },
  BHW: {
    tag: "BHW DESK",
    subtitle: "Barangay Health Worker",
    footerText: "RA 10173 Audit Enabled",
    badgeClass: "bg-primary-fixed text-on-primary-fixed",
  },
  PROFESSIONAL: {
    tag: "CLINICIAN",
    subtitle: "Healthcare Professional",
    footerText: "Clinical Audit Enabled",
    badgeClass:
      "bg-secondary-fixed/80 text-on-secondary-fixed border border-secondary-fixed-dim",
  },
  ADMIN: {
    tag: "ADMIN",
    subtitle: "System Administrator",
    footerText: "RA 10173 Compliant",
    badgeClass: "bg-primary-fixed text-on-primary-fixed",
  },
};

export function RoleShell({
  user,
  children,
}: {
  user: SessionUser;
  children: ReactNode;
}) {
  const navItems = ROLE_MODULES[user.role];
  const meta = ROLE_BADGE_META[user.role];

  return (
    <div className="flex flex-col items-start gap-6 lg:flex-row lg:gap-8">
      <aside className="flex w-full shrink-0 flex-col justify-between rounded-2xl border border-outline-variant/60 bg-surface-container-lowest p-5 shadow-xs lg:sticky lg:top-24 lg:w-64">
        <div className="space-y-5">
          <div className="rounded-xl border border-outline-variant/50 bg-surface-container-low/70 p-4">
            <div className="mb-2 flex items-center justify-between">
              <Link
                href={getRoleHomePath(user.role)}
                className={`inline-flex items-center rounded-full px-2.5 py-0.5 font-label text-xs font-semibold tracking-wide ${meta.badgeClass}`}
              >
                {meta.tag}
              </Link>
              <ShieldCheck className="h-4 w-4 text-primary" aria-hidden="true" />
            </div>
            <p className="truncate font-display text-sm font-bold text-on-surface">
              {user.fullName}
            </p>
            <p className="mt-0.5 truncate text-xs text-on-surface-variant">
              {meta.subtitle}
            </p>
            <p className="mt-0.5 truncate text-xs text-on-surface-variant">
              {user.email}
            </p>
          </div>

          <nav aria-label="Workspace navigation" className="space-y-1.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              if (item.primary) {
                return (
                  <Link
                    key={item.label}
                    href={item.href}
                    className="flex min-h-11 items-center gap-3 rounded-xl bg-primary-container px-3.5 py-2.5 font-label text-sm font-semibold text-on-primary shadow-xs transition-colors hover:bg-primary"
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{item.label}</span>
                  </Link>
                );
              }

              return (
                <Link
                  key={item.label}
                  href={item.href}
                  className="flex min-h-11 items-center gap-3 rounded-xl px-3.5 py-2.5 font-label text-sm font-semibold text-on-surface-variant transition-colors hover:bg-surface-container-low hover:text-primary"
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="mt-6 space-y-3 border-t border-outline-variant/50 pt-5">
          <div className="flex items-center gap-2.5 rounded-xl bg-tertiary-fixed/60 px-3.5 py-2.5 font-label text-xs font-semibold text-on-tertiary-fixed">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-tertiary" aria-hidden="true" />
            <span>{meta.footerText}</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <NotificationBell />
            <Link
              href="/"
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-outline-variant/80 bg-surface-container-lowest px-3 py-2 font-label text-xs font-semibold text-on-surface-variant transition-colors hover:bg-surface-container-low hover:text-primary"
            >
              <Home className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Home</span>
            </Link>
            <LogoutButton />
          </div>
        </div>
      </aside>

      <div className="min-w-0 flex-1 space-y-6 w-full">{children}</div>
    </div>
  );
}
