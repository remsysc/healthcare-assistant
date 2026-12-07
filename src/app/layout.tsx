import type { Metadata } from "next";
import { Inter, Plus_Jakarta_Sans, Public_Sans } from "next/font/google";
import { PhoneCall } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { HeaderNav } from "@/components/layout/header-nav";
import { PwaRuntime } from "@/components/layout/pwa-runtime";
import { getRoleHomePath } from "@/core/auth/routes";
import { getOptionalSession } from "@/modules/auth/session";
import "./globals.css";

const CABUYAO_SEAL_URL =
  "https://upload.wikimedia.org/wikipedia/en/7/79/Ph_seal_cabuyao_city.png";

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
    "Official public health portal of Barangay San Isidro Health Center, City of Cabuyao, Laguna. Book clinic visits, track prescriptions and medication reminders, and access free first-aid guides.",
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
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-xl focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-on-primary focus:shadow-lg print:hidden"
        >
          Skip to main content
        </a>
        <PwaRuntime />
        <header className="sticky top-0 z-30 w-full border-b border-outline-variant/60 bg-surface-container-lowest/95 backdrop-blur-xs print:hidden">
          <div className="h-1 w-full bg-primary" />
          <div className="mx-auto flex w-full max-w-7xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6 lg:px-8">
            <Link
              href="/"
              className="group flex min-h-11 min-w-0 items-center gap-2.5 rounded-lg py-0.5 sm:gap-3"
            >
              <div className="relative flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-surface-container-lowest p-0.5 ring-1 ring-outline-variant/80 sm:h-10 sm:w-10">
                <Image
                  src={CABUYAO_SEAL_URL}
                  alt="Official Seal of the City of Cabuyao, Laguna"
                  width={40}
                  height={40}
                  className="h-full w-full object-contain"
                />
              </div>
              <div className="flex min-w-0 flex-col">
                <span className="truncate font-display text-sm font-bold leading-snug tracking-tight text-on-surface transition-colors group-hover:text-primary sm:text-base">
                  Barangay San Isidro Health Center
                </span>
                <span className="truncate font-label text-xs font-semibold uppercase tracking-wider text-secondary">
                  City of Cabuyao, Laguna
                </span>
              </div>
            </Link>

            <HeaderNav
              portalHref={portalHref}
              isSignedIn={Boolean(session)}
              showPublicGuidesNav={showPublicGuidesNav}
            />
          </div>
        </header>

        <main id="main-content" className="w-full flex-1">
          {children}
        </main>

        <footer className="mt-auto w-full border-t border-outline-variant/60 bg-surface-container-lowest print:hidden">
          <div className="mx-auto flex w-full max-w-7xl flex-col items-start justify-between gap-4 px-4 py-5 text-xs text-on-surface-variant sm:px-6 md:flex-row md:items-center lg:px-8">
            <div className="flex items-center gap-3">
              <Image
                src={CABUYAO_SEAL_URL}
                alt="Official Seal of the City of Cabuyao"
                width={36}
                height={36}
                className="h-9 w-9 shrink-0 rounded-full object-contain"
              />
              <div className="space-y-0.5">
                <p className="font-display text-sm font-bold text-on-surface">
                  Barangay San Isidro Health Center
                </p>
                <p>
                  Public Health Service &bull; City Government of Cabuyao, Laguna
                </p>
              </div>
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
