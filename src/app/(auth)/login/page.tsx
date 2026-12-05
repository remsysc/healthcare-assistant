import { LogIn } from "lucide-react";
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
    <div className="mx-auto max-w-md space-y-5">
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="mb-5 flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-teal-50 text-teal-800">
            <LogIn className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900">Sign in</h1>
            <p className="text-xs text-slate-600">Access your Barangay Health Center workspace</p>
          </div>
        </div>

        <LoginForm />

        <p className="mt-4 text-center text-xs text-slate-600">
          New citizen patient?{" "}
          <Link href="/register" className="font-semibold text-teal-800 underline hover:text-teal-900">
            Create an account
          </Link>
        </p>
      </section>
    </div>
  );
}
