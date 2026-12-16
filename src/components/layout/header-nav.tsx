"use client";

import { ArrowUpRight, BookOpenCheck } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

export function HeaderNav({
  portalHref,
  isSignedIn,
  showPublicGuidesNav,
}: {
  portalHref: string;
  isSignedIn: boolean;
  showPublicGuidesNav: boolean;
}) {
  const pathname = usePathname();
  const isOnPortalRoute =
    pathname === portalHref || pathname.startsWith(`${portalHref}/`);
  const isOnResources = pathname.startsWith("/resources");

  return (
    <nav
      aria-label="Primary navigation"
      className="flex shrink-0 items-center gap-1.5 sm:gap-2"
    >
      {showPublicGuidesNav ? (
        <>
          <Link
            href="/#services"
            className="hidden min-h-11 items-center rounded-xl px-3 font-label text-xs font-bold text-on-surface-variant transition-colors hover:bg-surface-container-low hover:text-primary md:inline-flex"
          >
            Services
          </Link>
          <Link
            href="/#availability"
            className="hidden min-h-11 items-center rounded-xl px-3 font-label text-xs font-bold text-on-surface-variant transition-colors hover:bg-surface-container-low hover:text-primary md:inline-flex"
          >
            Medicine Stock
          </Link>
          <Link
            href="/resources"
            aria-current={isOnResources ? "page" : undefined}
            className={`inline-flex min-h-11 items-center gap-1.5 whitespace-nowrap rounded-xl px-3 font-label text-xs font-bold transition-colors ${
              isOnResources
                ? "bg-tertiary text-on-tertiary shadow-xs"
                : "border border-tertiary/25 bg-tertiary-fixed/70 text-on-tertiary-fixed hover:bg-tertiary-fixed"
            }`}
          >
            <BookOpenCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="sm:hidden">First Aid</span>
            <span className="hidden sm:inline">First Aid Guides</span>
          </Link>
        </>
      ) : null}
      {!isOnPortalRoute ? (
        <Link
          href={portalHref}
          className="inline-flex min-h-11 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl bg-primary-container px-4 font-label text-xs font-bold text-on-primary shadow-xs transition-colors hover:bg-primary"
        >
          <span>{isSignedIn ? "My Workspace" : "Sign In"}</span>
          <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        </Link>
      ) : null}
    </nav>
  );
}
