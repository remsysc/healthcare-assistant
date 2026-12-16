import { ArrowLeft, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { DomainError } from "@/core/errors";
import { getRoleHomePath } from "@/core/auth/routes";
import { requireSession } from "@/modules/auth/session";
import { verifyPrescriptionByReferenceCode } from "@/modules/prescriptions/service";

export const dynamic = "force-dynamic";

export default async function VerifyPrescriptionPage({
  params,
}: {
  params: Promise<{ referenceCode: string }>;
}) {
  const session = await requireSession();
  const { referenceCode } = await params;

  let result: Awaited<
    ReturnType<typeof verifyPrescriptionByReferenceCode>
  > | null = null;
  let errorMessage: string | null = null;

  try {
    result = await verifyPrescriptionByReferenceCode(
      session.user,
      referenceCode,
      { ipAddress: null }
    );
  } catch (error) {
    if (error instanceof DomainError) {
      errorMessage = error.message;
    } else {
      errorMessage = "Unable to verify prescription.";
    }
  }

  return (
    <div className="space-y-6">
      <section className="civic-sheet overflow-hidden rounded-2xl print:border print:shadow-none">
        <div className="h-1.5 w-full bg-primary" />
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-outline-variant/70 bg-surface-container-low/50 px-6 py-5 sm:px-8">
          <div className="flex items-center gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary-fixed text-primary">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <span className="font-label text-xs font-bold uppercase tracking-[0.14em] text-primary">
                Barangay San Isidro &bull; QR Authenticity Certificate
              </span>
              <h1 className="font-display text-2xl font-semibold text-on-surface">
                Prescription Verification
              </h1>
            </div>
          </div>
          <Link
            href={getRoleHomePath(session.user.role)}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-outline-variant bg-surface-container-lowest px-4 py-2 font-label text-xs font-bold text-on-surface transition-colors hover:border-primary hover:text-primary print:hidden"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to workspace</span>
          </Link>
        </div>

        <div className="p-6 sm:p-8">
          {errorMessage || !result ? (
            <div
              role="alert"
              className="rounded-xl border border-error/30 border-l-4 border-l-error bg-error-container/75 p-4 text-sm font-bold text-on-error-container"
            >
              {errorMessage ?? "Prescription not found."}
            </div>
          ) : (
            <div className="space-y-6 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-outline-variant/65 pb-5">
                <div>
                  <p className="font-label text-xs font-bold uppercase tracking-[0.14em] text-outline">
                    Reference Code
                  </p>
                  <p className="mt-1 font-mono text-2xl font-semibold text-primary tabular-nums">
                    {result.prescription.referenceCode}
                  </p>
                </div>
                <span
                  className={`inline-flex items-center gap-2 rounded-full border px-4 py-1.5 font-label text-xs font-bold uppercase tracking-wider ${
                    result.prescription.status === "ACTIVE"
                      ? "border-tertiary/25 bg-tertiary-fixed text-on-tertiary-fixed"
                      : result.prescription.status === "REVOKED"
                        ? "border-error/25 bg-error-container text-on-error-container"
                        : "border-outline-variant bg-surface-container-high text-on-surface-variant"
                  }`}
                >
                  <span
                    className={`h-2 w-2 rounded-full ${
                      result.prescription.status === "ACTIVE"
                        ? "bg-tertiary"
                        : result.prescription.status === "REVOKED"
                          ? "bg-error"
                          : "bg-outline"
                    }`}
                    aria-hidden="true"
                  />
                  <span>{result.prescription.status}</span>
                </span>
              </div>

              <dl className="grid divide-y divide-outline-variant/60 rounded-xl border border-outline-variant/65 bg-surface-container-low/55 text-xs sm:grid-cols-3 sm:divide-x sm:divide-y-0">
                <div className="p-4">
                  <dt className="font-label font-bold uppercase tracking-wider text-outline">
                    Patient
                  </dt>
                  <dd className="mt-1.5 text-sm font-bold text-on-surface">
                    {result.prescription.patient.fullName}
                  </dd>
                  <dd className="mt-0.5 font-mono text-on-surface-variant tabular-nums">
                    {result.prescription.patient.patientCode}
                  </dd>
                </div>
                <div className="p-4">
                  <dt className="font-label font-bold uppercase tracking-wider text-outline">
                    Prescriber
                  </dt>
                  <dd className="mt-1.5 text-sm font-bold text-on-surface">
                    {result.prescription.professional.fullName}
                  </dd>
                </div>
                <div className="p-4">
                  <dt className="font-label font-bold uppercase tracking-wider text-outline">
                    Issued Date
                  </dt>
                  <dd className="mt-1.5 font-mono text-sm font-semibold text-on-surface tabular-nums">
                    {result.prescription.issuedAt.toISOString().slice(0, 10)}
                  </dd>
                </div>
              </dl>

              <div className="space-y-3">
                <h2 className="font-label text-xs font-bold uppercase tracking-[0.14em] text-outline">
                  Prescribed Medications ({result.prescription.items.length})
                </h2>
                <ul className="divide-y divide-outline-variant/60 border-y border-outline-variant/60 text-sm text-on-surface">
                  {result.prescription.items.map((item) => (
                    <li
                      key={item.id}
                      className="flex flex-col justify-between gap-1 py-3.5 sm:flex-row sm:items-center"
                    >
                      <span className="font-bold text-on-surface">
                        {item.medicationName}{" "}
                        <span className="font-mono text-primary">
                          {item.dosage}
                        </span>
                      </span>
                      <span className="text-xs text-on-surface-variant">
                        {item.frequency} &middot;{" "}
                        <span className="font-mono">
                          {item.scheduleTimes.join(", ")}
                        </span>
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
