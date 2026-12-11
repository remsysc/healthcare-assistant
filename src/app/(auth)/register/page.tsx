import { BookOpenCheck, UserPlus } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { RegisterForm } from "@/components/auth/register-form";
import { getRoleHomePath } from "@/core/auth/routes";
import { getOptionalSession } from "@/modules/auth/session";

export const dynamic = "force-dynamic";

export default async function RegisterPage() {
  const session = await getOptionalSession();
  if (session) {
    redirect(getRoleHomePath(session.user.role));
  }

  return (
    <div className="flex min-h-[calc(100dvh-9.5rem)] w-full items-center justify-center px-4 py-8 sm:px-6 lg:py-12">
      <div className="w-full max-w-xl space-y-4">
      <section className="rounded-2xl border border-outline-variant/60 bg-surface-container-lowest p-7 shadow-sm sm:p-8">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary-fixed text-primary">
            <UserPlus className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <span className="font-label text-xs font-semibold uppercase tracking-wider text-primary-container">
              Barangay San Isidro &bull; Free Public Service
            </span>
            <h1 className="font-display text-xl font-bold text-on-surface">
              Resident registration
            </h1>
            <p className="text-xs text-on-surface-variant">
              Create your free resident account to view prescriptions, reminders, and clinic visits
            </p>
          </div>
        </div>

        <RegisterForm />

        <p className="mt-5 border-t border-outline-variant/50 pt-4 text-center text-xs text-on-surface-variant">
          Already registered?{" "}
          <Link
            href="/login"
            className="inline-flex min-h-11 items-center px-2 font-semibold text-primary-container hover:underline"
          >
            Sign in
          </Link>
        </p>
      </section>

      <Link
        href="/resources"
        className="flex min-h-11 items-center justify-center gap-2 rounded-2xl border border-tertiary/25 bg-tertiary-fixed/40 px-4 py-3 text-center font-label text-xs font-semibold text-on-tertiary-fixed transition-colors hover:bg-tertiary-fixed/70"
      >
        <BookOpenCheck className="h-4 w-4 shrink-0 text-tertiary" aria-hidden="true" />
        <span>Need emergency first-aid? Open free guides</span>
      </Link>
      </div>
    </div>
  );
}
