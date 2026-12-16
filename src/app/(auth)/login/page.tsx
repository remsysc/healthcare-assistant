import {
  BookOpenCheck,
  Clock,
  LogIn,
  MapPin,
  QrCode,
  ShieldCheck,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/auth/login-form";
import { getRoleHomePath } from "@/core/auth/routes";
import { BRAND } from "@/core/brand";
import { getOptionalSession } from "@/modules/auth/session";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const session = await getOptionalSession();
  if (session) {
    redirect(getRoleHomePath(session.user.role));
  }

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-9.5rem)] w-full max-w-screen-xl items-center px-4 py-10 sm:px-6 lg:px-10 lg:py-14">
      <div className="grid w-full grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-12">
        <div className="order-2 space-y-6 lg:order-1 lg:col-span-6">
          <div className="flex items-center gap-3.5">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-surface-container-lowest p-1 ring-1 ring-outline-variant">
              <Image
                src={BRAND.sealPath}
                alt="Official Seal of the City of Cabuyao"
                width={44}
                height={44}
                className="h-full w-full object-contain"
              />
            </div>
            <div>
              <p className="font-label text-xs font-bold uppercase tracking-[0.14em] text-secondary">
                {BRAND.municipality}
              </p>
              <p className="font-display text-lg font-semibold text-on-surface">
                {BRAND.name}
              </p>
            </div>
          </div>

          <div className="space-y-3">
            <h1 className="text-balance font-display text-3xl font-semibold leading-tight text-on-surface sm:text-4xl">
              Access your barangay health record and clinic workspace.
            </h1>
            <p className="text-sm leading-relaxed text-on-surface-variant sm:text-base">
              Residents can check active prescriptions, daily medication
              reminders, and clinic appointments. Barangay health workers and
              clinicians sign in here to manage triage and consultations.
            </p>
          </div>

          <div className="civic-sheet-quiet space-y-3 rounded-2xl p-5 text-xs text-on-surface-variant">
            <div className="flex items-center gap-2.5 font-bold text-on-surface">
              <ShieldCheck className="h-4 w-4 shrink-0 text-tertiary" aria-hidden="true" />
              <span>Free Public Health Service</span>
            </div>
            <div className="flex items-center gap-2.5">
              <MapPin className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              <span>Brgy. San Isidro Health Station, Cabuyao, Laguna</span>
            </div>
            <div className="flex items-center gap-2.5">
              <Clock className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              <span>Clinic Hours: Monday to Saturday, 8:00 AM - 5:00 PM</span>
            </div>
          </div>

          <Link
            href="/resources"
            className="flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-tertiary/30 bg-tertiary-fixed/65 px-5 py-3 font-label text-xs font-bold text-on-tertiary-fixed transition-colors hover:bg-tertiary-fixed"
          >
            <BookOpenCheck
              className="h-4 w-4 shrink-0 text-tertiary"
              aria-hidden="true"
            />
            <span>Need emergency first-aid? Open free guides without signing in</span>
          </Link>
        </div>

        <div className="order-1 lg:order-2 lg:col-span-6">
          <section className="civic-sheet mx-auto w-full max-w-md overflow-hidden rounded-2xl lg:ml-auto lg:mr-0">
            <div className="h-1.5 w-full bg-primary" />
            <div className="p-7 sm:p-8">
              <div className="mb-6 flex items-center gap-3.5 border-b border-outline-variant/60 pb-5">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary-fixed text-primary">
                  <LogIn className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <span className="font-label text-xs font-bold uppercase tracking-[0.14em] text-primary">
                    Portal Sign In
                  </span>
                  <h2 className="font-display text-2xl font-semibold text-on-surface">
                    Sign in
                  </h2>
                </div>
              </div>

              <LoginForm />
            </div>

            <div className="space-y-2 border-t border-outline-variant/70 bg-surface-container-low/75 px-7 py-4 text-center sm:px-8">
              <p className="text-xs text-on-surface-variant">
                New resident patient?{" "}
                <Link
                  href="/register"
                  className="inline-flex min-h-11 items-center px-1 font-bold text-primary hover:underline"
                >
                  Create a free resident account
                </Link>
              </p>
              <p className="flex items-center justify-center gap-1.5 text-xs text-on-surface-variant">
                <QrCode
                  className="h-3.5 w-3.5 shrink-0 text-primary"
                  aria-hidden="true"
                />
                <span>Have a walk-in claim code? Link it after signing in.</span>
              </p>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
