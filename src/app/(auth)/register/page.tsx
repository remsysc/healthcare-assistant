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
    <div className="mx-auto max-w-xl space-y-5">
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="mb-5 flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-teal-50 text-teal-800">
            <UserPlus className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900">Citizen registration</h1>
            <p className="text-xs text-slate-600">
              Create your account to view records, schedules, and appointments
            </p>
          </div>
        </div>

        <RegisterForm />

        <p className="mt-4 text-center text-xs text-slate-600">
          Already registered?{" "}
          <Link href="/login" className="font-semibold text-teal-800 underline hover:text-teal-900">
            Sign in
          </Link>
        </p>
      </section>
    </div>
  );
}
