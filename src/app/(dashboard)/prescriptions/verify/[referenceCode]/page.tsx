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

  let result: Awaited<ReturnType<typeof verifyPrescriptionByReferenceCode>> | null =
    null;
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
      <section className="space-y-6 rounded-2xl border border-outline-variant/60 bg-surface-container-lowest p-6 shadow-xs sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-outline-variant/50 pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-fixed/60 text-primary">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <span className="font-label text-xs font-semibold uppercase tracking-wider text-primary-container">
                Barangay San Isidro &bull; QR Authenticity Check
              </span>
              <h1 className="font-display text-xl font-bold text-on-surface">
                Prescription verification
              </h1>
            </div>
          </div>
          <Link
            href={getRoleHomePath(session.user.role)}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-outline-variant/80 bg-surface-container-lowest px-4 py-2 font-label text-xs font-semibold text-on-surface transition-colors hover:bg-surface-container-low"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to workspace</span>
          </Link>
        </div>

        {errorMessage || !result ? (
          <div
            role="alert"
            className="rounded-xl border border-error/30 bg-error-container/70 p-4 text-sm font-semibold text-on-error-container"
          >
            {errorMessage ?? "Prescription not found."}
          </div>
        ) : (
          <div className="space-y-6 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-label text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
                  Reference Code
                </p>
                <p className="mt-0.5 font-mono text-xl font-bold text-primary tabular-nums">
                  {result.prescription.referenceCode}
                </p>
              </div>
              <span
                className={`rounded-full px-3.5 py-1 font-label text-xs font-bold uppercase ${
                  result.prescription.status === "ACTIVE"
                    ? "bg-tertiary-fixed text-on-tertiary-fixed"
                    : result.prescription.status === "REVOKED"
                      ? "bg-error-container text-on-error-container"
                      : "bg-surface-container-high text-on-surface-variant"
                }`}
              >
                {result.prescription.status}
              </span>
            </div>

            <dl className="grid gap-4 rounded-xl bg-surface-container-low/60 p-4 text-xs sm:grid-cols-3">
              <div>
                <dt className="font-label font-semibold uppercase text-on-surface-variant">
                  Patient
                </dt>
                <dd className="mt-1 font-semibold text-on-surface">
                  {result.prescription.patient.fullName}
                </dd>
                <dd className="font-mono text-on-surface-variant tabular-nums">
                  {result.prescription.patient.patientCode}
                </dd>
              </div>
              <div>
                <dt className="font-label font-semibold uppercase text-on-surface-variant">
                  Prescriber
                </dt>
                <dd className="mt-1 font-semibold text-on-surface">
                  {result.prescription.professional.fullName}
                </dd>
              </div>
              <div>
                <dt className="font-label font-semibold uppercase text-on-surface-variant">
                  Issued Date
                </dt>
                <dd className="mt-1 font-semibold text-on-surface tabular-nums">
                  {result.prescription.issuedAt.toISOString().slice(0, 10)}
                </dd>
              </div>
            </dl>

            <div className="space-y-2.5">
              <h2 className="font-label text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
                Prescribed Medications ({result.prescription.items.length})
              </h2>
              <ul className="divide-y divide-outline-variant/50 border-y border-outline-variant/50 text-xs text-on-surface">
                {result.prescription.items.map((item) => (
                  <li key={item.id} className="py-3">
                    <span className="font-semibold">
                      {item.medicationName} {item.dosage}
                    </span>{" "}
                    <span className="text-on-surface-variant">
                      &mdash; {item.frequency} ({item.scheduleTimes.join(", ")})
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
