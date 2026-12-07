"use client";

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
      className="flex shrink-0 items-center gap-1 sm:gap-2"
    >
      {showPublicGuidesNav ? (
        <>
          <Link
            href="/#services"
            className="hidden min-h-11 items-center rounded-xl px-3 font-label text-xs font-semibold text-on-surface-variant transition-colors hover:bg-surface-container-low hover:text-primary md:inline-flex"
          >
            Services
          </Link>
          <Link
            href="/#availability"
            className="hidden min-h-11 items-center rounded-xl px-3 font-label text-xs font-semibold text-on-surface-variant transition-colors hover:bg-surface-container-low hover:text-primary md:inline-flex"
          >
            Medicine Stock
          </Link>
          <Link
            href="/resources"
            aria-current={isOnResources ? "page" : undefined}
            className={`inline-flex min-h-11 items-center whitespace-nowrap rounded-xl px-2.5 font-label text-xs font-semibold transition-colors sm:px-3 ${
              isOnResources
                ? "bg-tertiary-fixed/80 text-on-tertiary-fixed"
                : "text-tertiary hover:bg-tertiary-fixed/60"
            }`}
          >
            <span className="sm:hidden">First Aid</span>
            <span className="hidden sm:inline">First Aid Guides</span>
          </Link>
        </>
      ) : null}
      {!isOnPortalRoute ? (
        <Link
          href={portalHref}
          className="inline-flex min-h-11 shrink-0 items-center whitespace-nowrap rounded-xl bg-primary-container px-3.5 font-label text-xs font-semibold text-on-primary transition-colors hover:bg-primary sm:px-4"
        >
          {isSignedIn ? "My Workspace" : "Sign In"}
        </Link>
      ) : null}
    </nav>
  );
}
