import { UserPlus } from "lucide-react";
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
    <div className="mx-auto max-w-xl py-4 sm:py-8">
      <section className="rounded-2xl border border-outline-variant/60 bg-surface-container-lowest p-7 shadow-lg shadow-on-surface/5 sm:p-8">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary-fixed text-primary">
            <UserPlus className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <span className="font-label text-xs font-semibold uppercase tracking-wider text-primary-container">
              Resident Portal
            </span>
            <h1 className="font-display text-xl font-bold text-on-surface">
              Citizen registration
            </h1>
            <p className="text-xs text-on-surface-variant">
              Create your Cabuyao resident account to view records, schedules, and appointments
            </p>
          </div>
        </div>

        <RegisterForm />

        <p className="mt-5 border-t border-outline-variant/50 pt-4 text-center text-xs text-on-surface-variant">
          Already registered?{" "}
          <Link
            href="/login"
            className="font-semibold text-primary-container hover:underline"
          >
            Sign in
          </Link>
        </p>
      </section>
    </div>
  );
}
