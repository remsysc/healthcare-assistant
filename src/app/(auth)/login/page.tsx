import { BookOpenCheck, LogIn, QrCode, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/auth/login-form";
import { getRoleHomePath } from "@/core/auth/routes";
import { getOptionalSession } from "@/modules/auth/session";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const session = await getOptionalSession();
  if (session) {
    redirect(getRoleHomePath(session.user.role));
  }

  return (
    <div className="mx-auto max-w-md space-y-4 py-4 sm:py-8">
      <section className="rounded-2xl border border-outline-variant/60 bg-surface-container-lowest p-7 shadow-sm sm:p-8">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary-fixed text-primary">
            <LogIn className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <span className="font-label text-xs font-semibold uppercase tracking-wider text-primary-container">
              Barangay San Isidro Health Center
            </span>
            <h1 className="font-display text-xl font-bold text-on-surface">
              Sign in
            </h1>
            <p className="text-xs text-on-surface-variant">
              Access your resident health record or clinic workspace
            </p>
          </div>
        </div>

        <LoginForm />

        <div className="mt-6 space-y-2 border-t border-outline-variant/50 pt-5 text-center">
          <p className="text-xs text-on-surface-variant">
            New resident patient?{" "}
            <Link
              href="/register"
              className="inline-flex min-h-11 items-center font-semibold text-primary-container hover:underline"
            >
              Create a free resident account
            </Link>
          </p>
          <p className="flex items-center justify-center gap-1.5 text-xs text-on-surface-variant">
            <QrCode className="h-3.5 w-3.5 shrink-0 text-primary-container" aria-hidden="true" />
            <span>Have a walk-in claim code? Link it after signing in.</span>
          </p>
          <div className="pt-1">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-tertiary-fixed/60 px-3 py-1 font-label text-xs font-semibold text-on-tertiary-fixed">
              <ShieldCheck className="h-3.5 w-3.5 text-tertiary" aria-hidden="true" />
              <span>Protected under RA 10173</span>
            </span>
          </div>
        </div>
      </section>

      <Link
        href="/resources"
        className="flex min-h-11 items-center justify-center gap-2 rounded-2xl border border-tertiary/25 bg-tertiary-fixed/40 px-4 py-3 font-label text-xs font-semibold text-on-tertiary-fixed transition-colors hover:bg-tertiary-fixed/70"
      >
        <BookOpenCheck className="h-4 w-4 text-tertiary" aria-hidden="true" />
        <span>Need emergency first-aid? Open guides without signing in</span>
      </Link>
    </div>
  );
}
