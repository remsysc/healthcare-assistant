"use client";

import {
  Activity,
  BellRing,
  BookOpenCheck,
  CalendarClock,
  FileText,
  Home,
  Pill,
  ShieldCheck,
  Stethoscope,
  UserCheck,
  Users,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import type { UserRole } from "@/core/auth/rbac";
import { getRoleHomePath } from "@/core/auth/routes";
import { LogoutButton } from "@/components/auth/logout-button";
import { NotificationBell } from "@/components/layout/notification-bell";
import type { SessionUser } from "@/modules/auth/session";

interface NavModuleItem {
  label: string;
  href: string;
  matchPath: string;
  hash?: string;
  icon: LucideIcon;
  isDefaultSection?: boolean;
}

const ROLE_MODULES: Record<UserRole, NavModuleItem[]> = {
  CITIZEN: [
    {
      label: "Medication Schedule",
      href: "/citizen#schedule",
      matchPath: "/citizen",
      hash: "#schedule",
      icon: BellRing,
      isDefaultSection: true,
    },
    {
      label: "Appointments",
      href: "/citizen#appointments",
      matchPath: "/citizen",
      hash: "#appointments",
      icon: CalendarClock,
    },
    {
      label: "Prescriptions",
      href: "/citizen#prescriptions",
      matchPath: "/citizen",
      hash: "#prescriptions",
      icon: FileText,
    },
    {
      label: "Emergency Guides",
      href: "/resources",
      matchPath: "/resources",
      icon: BookOpenCheck,
    },
    {
      label: "Profile & Claim",
      href: "/citizen#profile",
      matchPath: "/citizen",
      hash: "#profile",
      icon: UserCheck,
    },
  ],
  BHW: [
    {
      label: "Patient & Rx Lookup",
      href: "/bhw#search-rx",
      matchPath: "/bhw",
      hash: "#search-rx",
      icon: FileText,
      isDefaultSection: true,
    },
    {
      label: "Clinic Queue",
      href: "/bhw#appointments",
      matchPath: "/bhw",
      hash: "#appointments",
      icon: CalendarClock,
    },
    {
      label: "Register Walk-In",
      href: "/bhw#walk-in",
      matchPath: "/bhw",
      hash: "#walk-in",
      icon: Users,
    },
    {
      label: "Clinic Board",
      href: "/bhw#clinic-board",
      matchPath: "/bhw",
      hash: "#clinic-board",
      icon: Pill,
    },
  ],
  PROFESSIONAL: [
    {
      label: "Consultations & Rx",
      href: "/professional#consultations",
      matchPath: "/professional",
      hash: "#consultations",
      icon: Stethoscope,
      isDefaultSection: true,
    },
    {
      label: "Availability & Queue",
      href: "/professional#slots",
      matchPath: "/professional",
      hash: "#slots",
      icon: CalendarClock,
    },
  ],
  ADMIN: [
    {
      label: "Operations Overview",
      href: "/admin#health",
      matchPath: "/admin",
      hash: "#health",
      icon: Activity,
      isDefaultSection: true,
    },
    {
      label: "User Accounts",
      href: "/admin#users",
      matchPath: "/admin",
      hash: "#users",
      icon: Users,
    },
    {
      label: "Audit Logs",
      href: "/admin#audit",
      matchPath: "/admin",
      hash: "#audit",
      icon: FileText,
    },
    {
      label: "Clinic Board",
      href: "/admin#clinic-board",
      matchPath: "/admin",
      hash: "#clinic-board",
      icon: Pill,
    },
    {
      label: "Manage Guides",
      href: "/admin#resource-editor",
      matchPath: "/admin",
      hash: "#resource-editor",
      icon: BookOpenCheck,
    },
  ],
};

const ROLE_BADGE_META: Record<
  UserRole,
  { tag: string; subtitle: string; badgeClass: string }
> = {
  CITIZEN: {
    tag: "RESIDENT",
    subtitle: "Citizen / Patient",
    badgeClass:
      "bg-secondary-fixed text-on-secondary-fixed border border-secondary-fixed-dim",
  },
  BHW: {
    tag: "BHW DESK",
    subtitle: "Barangay Health Worker",
    badgeClass:
      "bg-primary-fixed text-on-primary-fixed border border-primary-fixed-dim",
  },
  PROFESSIONAL: {
    tag: "CLINICIAN",
    subtitle: "Healthcare Professional",
    badgeClass:
      "bg-tertiary-fixed text-on-tertiary-fixed border border-tertiary/20",
  },
  ADMIN: {
    tag: "ADMIN",
    subtitle: "System Administrator",
    badgeClass:
      "bg-primary-fixed text-on-primary-fixed border border-primary-fixed-dim",
  },
};

export function RoleShell({
  user,
  children,
}: {
  user: SessionUser;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const [activeHash, setActiveHash] = useState("");
  const navItems = ROLE_MODULES[user.role];
  const meta = ROLE_BADGE_META[user.role];
  const showSubtitle =
    meta.subtitle.trim().toLowerCase() !== user.fullName.trim().toLowerCase();

  useEffect(() => {
    function syncHash() {
      setActiveHash(window.location.hash);
    }
    syncHash();
    window.addEventListener("hashchange", syncHash);

    const sectionHashes = navItems
      .map((item) => item.hash)
      .filter((hash): hash is string => Boolean(hash));
    const observedElements = sectionHashes
      .map((hash) => document.getElementById(hash.slice(1)))
      .filter((el): el is HTMLElement => el !== null);

    let observer: IntersectionObserver | null = null;
    if (
      observedElements.length > 0 &&
      typeof IntersectionObserver !== "undefined"
    ) {
      observer = new IntersectionObserver(
        (entries) => {
          const visible = entries
            .filter((entry) => entry.isIntersecting)
            .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
          if (visible[0]?.target.id) {
            setActiveHash(`#${visible[0].target.id}`);
          }
        },
        { rootMargin: "-96px 0px -60% 0px", threshold: 0.05 }
      );
      for (const el of observedElements) {
        observer.observe(el);
      }
    }

    return () => {
      window.removeEventListener("hashchange", syncHash);
      observer?.disconnect();
    };
  }, [pathname, navItems]);

  function isNavItemActive(item: NavModuleItem): boolean {
    if (item.matchPath === "/resources") {
      return pathname.startsWith("/resources");
    }
    if (pathname !== item.matchPath) {
      return false;
    }
    if (activeHash) {
      return item.hash === activeHash;
    }
    return Boolean(item.isDefaultSection);
  }

  return (
    <div className="flex flex-col items-start gap-6 lg:flex-row lg:gap-8">
      <div className="w-full space-y-3 lg:hidden">
        <div className="civic-sheet flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2.5">
              <span
                className={`inline-flex items-center rounded-full px-2.5 py-0.5 font-label text-xs font-bold tracking-wider ${meta.badgeClass}`}
              >
                {meta.tag}
              </span>
              <span className="truncate font-display text-base font-semibold text-on-surface">
                {user.fullName}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <NotificationBell />
            <LogoutButton />
          </div>
        </div>

        <nav
          aria-label="Workspace navigation"
          className="flex gap-2 overflow-x-auto pb-1"
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = isNavItemActive(item);
            return (
              <Link
                key={item.label}
                href={item.href}
                onClick={() => setActiveHash(item.hash ?? "")}
                aria-current={active ? "page" : undefined}
                className={`inline-flex min-h-11 shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 font-label text-xs font-bold transition-colors ${
                  active
                    ? "bg-primary-container text-on-primary shadow-xs"
                    : "border border-outline-variant/80 bg-surface-container-lowest text-on-surface-variant hover:border-primary/40 hover:text-primary"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <aside className="civic-sheet-quiet hidden w-full shrink-0 flex-col justify-between rounded-2xl p-4 lg:sticky lg:top-24 lg:flex lg:w-68">
        <div className="space-y-5">
          <div className="rounded-xl border border-outline-variant/60 bg-surface-container-lowest p-4">
            <div className="mb-2.5 flex items-center justify-between">
              <Link
                href={getRoleHomePath(user.role)}
                className={`inline-flex min-h-9 items-center rounded-full px-3 py-1 font-label text-xs font-bold tracking-wider ${meta.badgeClass}`}
              >
                {meta.tag}
              </Link>
              <ShieldCheck
                className="h-4 w-4 text-primary"
                aria-hidden="true"
              />
            </div>
            <p className="truncate font-display text-base font-semibold text-on-surface">
              {user.fullName}
            </p>
            {showSubtitle ? (
              <p className="mt-0.5 truncate text-xs font-bold text-on-surface-variant">
                {meta.subtitle}
              </p>
            ) : null}
            <p className="mt-1 truncate font-mono text-xs text-on-surface-variant">
              {user.email}
            </p>
          </div>

          <div className="space-y-1">
            <p className="px-3 pb-1 font-label text-xs font-bold uppercase tracking-[0.14em] text-outline">
              Workspace
            </p>
            <nav
              aria-label="Workspace sidebar navigation"
              className="space-y-1"
            >
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = isNavItemActive(item);
                return (
                  <Link
                    key={item.label}
                    href={item.href}
                    onClick={() => setActiveHash(item.hash ?? "")}
                    aria-current={active ? "page" : undefined}
                    className={`flex min-h-11 items-center gap-3 rounded-xl px-3.5 py-2.5 font-label text-sm font-bold transition-all ${
                      active
                        ? "border border-primary/20 bg-surface-container-lowest text-primary shadow-xs"
                        : "border border-transparent text-on-surface-variant hover:bg-surface-container-lowest/70 hover:text-on-surface"
                    }`}
                  >
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition-colors ${
                        active
                          ? "bg-primary-fixed text-primary"
                          : "bg-surface-container-high/70 text-on-surface-variant"
                      }`}
                    >
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <span className="truncate">{item.label}</span>
                  </Link>
                );
              })}
            </nav>
          </div>
        </div>

        <div className="mt-6 space-y-2 border-t border-outline-variant/75 pt-4">
          <div className="grid grid-cols-2 gap-2">
            <NotificationBell />
            <Link
              href="/"
              className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-outline-variant/80 bg-surface-container-lowest px-3 py-2 font-label text-xs font-bold text-on-surface-variant transition-colors hover:border-primary/40 hover:text-primary"
            >
              <Home className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Portal</span>
            </Link>
          </div>
          <div className="[&>button]:w-full [&>button]:justify-center">
            <LogoutButton />
          </div>
        </div>
      </aside>

      <div className="min-w-0 w-full flex-1 space-y-6">{children}</div>
    </div>
  );
}
