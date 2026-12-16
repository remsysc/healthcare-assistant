import type { Metadata } from "next";
import {
  Atkinson_Hyperlegible,
  JetBrains_Mono,
  Newsreader,
} from "next/font/google";
import { MapPin, PhoneCall } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { HeaderNav } from "@/components/layout/header-nav";
import { PwaRuntime } from "@/components/layout/pwa-runtime";
import { getRoleHomePath } from "@/core/auth/routes";
import { BRAND } from "@/core/brand";
import { getOptionalSession } from "@/modules/auth/session";
import "./globals.css";

const atkinsonHyperlegible = Atkinson_Hyperlegible({
  subsets: ["latin"],
  variable: "--font-atkinson",
  weight: ["400", "700"],
  display: "swap",
});

const newsreader = Newsreader({
  subsets: ["latin"],
  variable: "--font-newsreader",
  weight: ["500", "600", "700"],
  style: ["normal", "italic"],
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  weight: ["400", "500", "600"],
  display: "swap",
});

export const metadata: Metadata = {
  title: BRAND.fullTitle,
  description: BRAND.description,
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
      className={`${atkinsonHyperlegible.variable} ${newsreader.variable} ${jetbrainsMono.variable}`}
    >
      <body className="flex min-h-screen flex-col bg-surface font-sans text-on-surface antialiased selection:bg-primary-fixed selection:text-on-primary-fixed">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-xl focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-bold focus:text-on-primary focus:shadow-lg print:hidden"
        >
          Skip to main content
        </a>
        <PwaRuntime />
        <header className="sticky top-0 z-30 w-full border-b border-outline-variant/75 bg-surface-container-lowest/95 backdrop-blur-sm print:hidden">
          <div className="flex h-1 w-full">
            <div className="h-full flex-1 bg-primary" />
            <div className="h-full w-24 bg-secondary" />
            <div className="h-full w-16 bg-tertiary" />
          </div>
          <div className="mx-auto flex w-full max-w-screen-2xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6 lg:px-10">
            <Link
              href="/"
              className="group flex min-h-11 min-w-0 items-center gap-3 rounded-xl py-0.5 pr-2 transition-opacity hover:opacity-95"
            >
              <div className="relative flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-surface p-0.5 ring-1 ring-outline-variant sm:h-11 sm:w-11">
                <Image
                  src={BRAND.sealPath}
                  alt="Official Seal of the City of Cabuyao, Laguna"
                  width={44}
                  height={44}
                  className="h-full w-full object-contain"
                />
              </div>
              <div className="flex min-w-0 flex-col">
                <span className="truncate font-display text-base font-semibold leading-tight tracking-tight text-on-surface transition-colors group-hover:text-primary sm:text-lg">
                  {BRAND.name}
                </span>
                <span className="truncate font-label text-xs font-bold uppercase tracking-[0.14em] text-secondary">
                  {BRAND.municipality}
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

        <footer className="mt-auto w-full border-t border-outline-variant/80 bg-surface-container-low print:hidden">
          <div className="mx-auto flex w-full max-w-screen-2xl flex-col items-start justify-between gap-6 px-4 py-7 text-xs text-on-surface-variant sm:px-6 md:flex-row md:items-center lg:px-10">
            <div className="flex items-center gap-3.5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface-container-lowest p-1 ring-1 ring-outline-variant/80">
                <Image
                  src={BRAND.sealPath}
                  alt="Official Seal of the City of Cabuyao"
                  width={36}
                  height={36}
                  className="h-full w-full rounded-full object-contain"
                />
              </div>
              <div className="space-y-0.5">
                <p className="font-display text-base font-semibold text-on-surface">
                  {BRAND.name}
                </p>
                <p className="flex items-center gap-1.5 text-xs text-on-surface-variant">
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                  <span>Public Health Service &bull; City Government of Cabuyao, Laguna</span>
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 font-label font-bold">
              {showPublicGuidesNav ? (
                <Link
                  href="/resources"
                  className="inline-flex min-h-11 items-center text-on-surface-variant transition-colors hover:text-primary"
                >
                  First Aid &amp; CPR Guides
                </Link>
              ) : null}
              <Link
                href={portalHref}
                className="inline-flex min-h-11 items-center text-on-surface-variant transition-colors hover:text-primary"
              >
                {session ? "My Workspace" : "Resident Sign In"}
              </Link>
              <a
                href="tel:911"
                className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-error/25 bg-error-container/70 px-3.5 text-on-error-container transition-colors hover:bg-error-container"
              >
                <PhoneCall className="h-3.5 w-3.5 shrink-0 text-error" aria-hidden="true" />
                <span>24/7 Emergency: 911 / 117</span>
              </a>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
