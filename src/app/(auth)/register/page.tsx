import { BookOpenCheck, CheckCircle2, UserPlus } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { RegisterForm } from "@/components/auth/register-form";
import { getRoleHomePath } from "@/core/auth/routes";
import { BRAND } from "@/core/brand";
import { getOptionalSession } from "@/modules/auth/session";

export const dynamic = "force-dynamic";

export default async function RegisterPage() {
  const session = await getOptionalSession();
  if (session) {
    redirect(getRoleHomePath(session.user.role));
  }

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-9.5rem)] w-full max-w-screen-xl items-start px-4 py-10 sm:px-6 lg:px-10 lg:py-14">
      <div className="grid w-full grid-cols-1 items-start gap-8 lg:grid-cols-12 lg:gap-12">
        <div className="order-2 space-y-6 lg:sticky lg:top-28 lg:order-1 lg:col-span-5">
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
              Create your free resident health account.
            </h1>
            <p className="text-sm leading-relaxed text-on-surface-variant">
              Open to all Barangay San Isidro residents. Book clinic visits,
              track daily medications, and keep digital copies of your
              prescriptions in one place.
            </p>
          </div>

          <ul className="civic-sheet-quiet divide-y divide-outline-variant/60 rounded-2xl px-5 py-2 text-xs text-on-surface">
            <li className="flex items-start gap-2.5 py-3">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-tertiary" aria-hidden="true" />
              <span>Book barangay consultations and track queue status</span>
            </li>
            <li className="flex items-start gap-2.5 py-3">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-tertiary" aria-hidden="true" />
              <span>Download QR-verified PDF prescriptions anytime</span>
            </li>
            <li className="flex items-start gap-2.5 py-3">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-tertiary" aria-hidden="true" />
              <span>Link an existing BHW walk-in claim code right after signup</span>
            </li>
          </ul>

          <Link
            href="/resources"
            className="flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-tertiary/30 bg-tertiary-fixed/65 px-5 py-3 font-label text-xs font-bold text-on-tertiary-fixed transition-colors hover:bg-tertiary-fixed"
          >
            <BookOpenCheck
              className="h-4 w-4 shrink-0 text-tertiary"
              aria-hidden="true"
            />
            <span>Need emergency first-aid? Open free guides</span>
          </Link>
        </div>

        <div className="order-1 lg:order-2 lg:col-span-7">
          <section className="civic-sheet overflow-hidden rounded-2xl">
            <div className="h-1.5 w-full bg-primary" />
            <div className="p-7 sm:p-8">
              <div className="mb-6 flex items-center gap-3.5 border-b border-outline-variant/60 pb-5">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary-fixed text-primary">
                  <UserPlus className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <span className="font-label text-xs font-bold uppercase tracking-[0.14em] text-primary">
                    Barangay San Isidro &bull; Free Public Service
                  </span>
                  <h2 className="font-display text-2xl font-semibold text-on-surface">
                    Resident registration
                  </h2>
                </div>
              </div>

              <RegisterForm />
            </div>

            <div className="border-t border-outline-variant/70 bg-surface-container-low/75 px-7 py-4 text-center sm:px-8">
              <p className="text-xs text-on-surface-variant">
                Already registered?{" "}
                <Link
                  href="/login"
                  className="inline-flex min-h-11 items-center px-2 font-bold text-primary hover:underline"
                >
                  Sign in
                </Link>
              </p>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
