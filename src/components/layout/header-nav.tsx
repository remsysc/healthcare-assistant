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
            className="hidden min-h-9 items-center rounded-full px-3 font-label text-sm font-medium text-on-surface-variant transition-colors hover:text-on-surface md:inline-flex"
          >
            Services
          </Link>
          <Link
            href="/#availability"
            className="hidden min-h-9 items-center rounded-full px-3 font-label text-sm font-medium text-on-surface-variant transition-colors hover:text-on-surface md:inline-flex"
          >
            Medicine Stock
          </Link>
          <Link
            href="/resources"
            aria-current={isOnResources ? "page" : undefined}
            className={`inline-flex min-h-9 items-center gap-1.5 whitespace-nowrap rounded-full px-3 font-label text-sm font-medium transition-colors ${
              isOnResources
                ? "bg-secondary-fixed text-on-secondary-fixed"
                : "border border-outline-variant bg-surface text-on-surface-variant hover:text-on-surface"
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
          className="inline-flex min-h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-primary px-4 font-label text-sm font-medium text-on-primary transition-colors hover:bg-primary-container"
        >
          <span>{isSignedIn ? "My Workspace" : "Sign In"}</span>
          <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        </Link>
      ) : null}
    </nav>
  );
}
