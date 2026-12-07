import type { Metadata } from "next";
import { Inter, Plus_Jakarta_Sans, Public_Sans } from "next/font/google";
import { Building2, ShieldCheck } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { PwaRuntime } from "@/components/layout/pwa-runtime";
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
  title: "Barangay HealthCare Assistant — City of Cabuyao",
  description:
    "Single Barangay Health Center assistant for prescriptions, reminders, consultations, and offline emergency guides.",
  manifest: "/manifest.webmanifest",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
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
        <header className="sticky top-0 z-30 w-full border-b border-outline-variant/60 bg-surface-container-lowest shadow-xs">
          <div className="h-1 w-full bg-gradient-to-r from-primary via-primary-container to-secondary" />
          <div className="mx-auto flex w-full max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
            <Link href="/" className="group flex items-center gap-3 rounded-lg">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary text-on-primary ring-2 ring-secondary-fixed">
                <Building2 className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="flex flex-col">
                <span className="font-display text-base font-bold leading-tight tracking-tight text-on-surface transition-colors group-hover:text-primary sm:text-lg">
                  Barangay HealthCare Assistant
                </span>
                <span className="font-label text-xs font-semibold uppercase tracking-wider text-secondary">
                  City of Cabuyao, Laguna
                </span>
              </div>
            </Link>

            <div className="hidden items-center gap-2 rounded-full border border-tertiary-fixed bg-tertiary-fixed/60 px-3 py-1.5 font-label text-xs font-semibold text-on-tertiary-fixed sm:inline-flex">
              <ShieldCheck className="h-3.5 w-3.5 text-tertiary" aria-hidden="true" />
              <span>RA 10173 Protected PWA</span>
            </div>
          </div>
        </header>

        <main
          id="main-content"
          className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:py-8"
        >
          {children}
        </main>

        <footer className="mt-auto w-full border-t border-outline-variant/60 bg-surface-container-lowest">
          <div className="mx-auto flex w-full max-w-7xl flex-col items-center justify-between gap-3 px-4 py-4 text-xs text-on-surface-variant sm:px-6 md:flex-row">
            <p>
              &copy; 2026 City Government of Cabuyao, Laguna &bull; Barangay
              HealthCare Assistant
            </p>
            <div className="flex flex-wrap items-center gap-5 font-label font-semibold">
              <Link href="/resources" className="transition-colors hover:text-primary">
                First Aid &amp; CPR Guides
              </Link>
              <Link href="/login" className="transition-colors hover:text-primary">
                Portal Sign In
              </Link>
              <span className="text-on-surface-variant">
                24/7 Emergency: <strong className="text-on-surface">911 / 117</strong>
              </span>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
