import type { Metadata } from "next";
import { Inter, Plus_Jakarta_Sans, Public_Sans } from "next/font/google";
import { Building2, PhoneCall } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { PwaRuntime } from "@/components/layout/pwa-runtime";
import { getRoleHomePath } from "@/core/auth/routes";
import { getOptionalSession } from "@/modules/auth/session";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-plus-jakarta",
  weight: ["600", "700", "800"],
  display: "swap",
});

const publicSans = Public_Sans({
  subsets: ["latin"],
  variable: "--font-public-sans",
  weight: ["500", "600", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Barangay San Isidro Health Center — City of Cabuyao",
  description:
    "Official public health portal of Barangay San Isidro Health Center, City of Cabuyao, Laguna. Book clinic visits, track prescriptions and medication reminders, and access offline first-aid guides.",
  manifest: "/manifest.webmanifest",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  const session = await getOptionalSession();
  const portalHref = session ? getRoleHomePath(session.user.role) : "/login";
  const showPublicGuidesNav = !session || session.user.role === "CITIZEN";

  return (
    <html
      lang="en"
      className={`${inter.variable} ${plusJakartaSans.variable} ${publicSans.variable}`}
    >
      <body className="flex min-h-screen flex-col bg-surface font-sans text-on-surface antialiased">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-xl focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-on-primary focus:shadow-lg"
        >
          Skip to main content
        </a>
        <PwaRuntime />
        <header className="sticky top-0 z-30 w-full border-b border-outline-variant/60 bg-surface-container-lowest">
          <div className="h-1 w-full bg-primary" />
          <div className="mx-auto flex w-full max-w-7xl items-center justify-between gap-4 px-4 py-2.5 sm:px-6">
            <Link
              href="/"
              className="group flex min-h-11 items-center gap-3 rounded-lg py-0.5"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary text-on-primary ring-2 ring-secondary-fixed">
                <Building2 className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="flex flex-col">
                <span className="font-display text-sm font-bold leading-tight tracking-tight text-on-surface transition-colors group-hover:text-primary sm:text-base">
                  Barangay San Isidro Health Center
                </span>
                <span className="font-label text-xs font-semibold uppercase tracking-wider text-secondary">
                  City of Cabuyao, Laguna
                </span>
              </div>
            </Link>

            <nav
              aria-label="Primary navigation"
              className="flex items-center gap-1 sm:gap-2"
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
                    className="hidden min-h-11 items-center whitespace-nowrap rounded-xl px-3 font-label text-xs font-semibold text-tertiary transition-colors hover:bg-tertiary-fixed/60 sm:inline-flex"
                  >
                    First Aid Guides
                  </Link>
                </>
              ) : null}
              <Link
                href={portalHref}
                className="inline-flex min-h-11 shrink-0 items-center whitespace-nowrap rounded-xl bg-primary-container px-4 font-label text-xs font-semibold text-on-primary transition-colors hover:bg-primary"
              >
                {session ? "My Workspace" : "Sign In"}
              </Link>
            </nav>
          </div>
        </header>

        <main
          id="main-content"
          className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:py-8"
        >
          {children}
        </main>

        <footer className="mt-auto w-full border-t border-outline-variant/60 bg-surface-container-lowest">
          <div className="mx-auto flex w-full max-w-7xl flex-col items-start justify-between gap-4 px-4 py-5 text-xs text-on-surface-variant sm:px-6 md:flex-row md:items-center">
            <div className="space-y-1">
              <p className="font-display text-sm font-bold text-on-surface">
                Barangay San Isidro Health Center
              </p>
              <p>
                Public Health Service &bull; City Government of Cabuyao, Laguna
                &bull; Protected under RA 10173
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-1 font-label font-semibold">
              {showPublicGuidesNav ? (
                <Link
                  href="/resources"
                  className="inline-flex min-h-11 items-center transition-colors hover:text-primary"
                >
                  First Aid &amp; CPR Guides
                </Link>
              ) : null}
              <Link
                href={portalHref}
                className="inline-flex min-h-11 items-center transition-colors hover:text-primary"
              >
                {session ? "My Workspace" : "Resident Sign In"}
              </Link>
              <a
                href="tel:911"
                className="inline-flex min-h-11 items-center gap-1.5 text-error transition-colors hover:underline"
              >
                <PhoneCall className="h-3.5 w-3.5" aria-hidden="true" />
                <span>24/7 Emergency: 911 / 117</span>
              </a>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
