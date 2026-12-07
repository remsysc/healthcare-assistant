import type { Metadata } from "next";
import { Activity, HeartPulse } from "lucide-react";
import type { ReactNode } from "react";
import { PwaRuntime } from "@/components/layout/pwa-runtime";
import "./globals.css";

export const metadata: Metadata = {
  title: "HealthCare Assistant App",
  description: "Single Barangay Health Center assistant for prescriptions, reminders, consultations, and emergency guides.",
  manifest: "/manifest.webmanifest",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">
        <PwaRuntime />
        <header className="border-b border-slate-200 bg-white">
          <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-teal-700 text-white">
                <HeartPulse className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <p className="text-sm font-semibold tracking-tight text-slate-900">
                  HealthCare Assistant
                </p>
                <p className="text-xs text-slate-600">Barangay Health Center</p>
              </div>
            </div>
            <div className="flex items-center gap-2 rounded-full border border-teal-200 bg-teal-50 px-3 py-1 text-xs font-medium text-teal-800">
              <Activity className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Barangay Health PWA</span>
            </div>
          </div>
        </header>
        <main className="mx-auto max-w-6xl px-4 py-6">{children}</main>
      </body>
    </html>
  );
}
