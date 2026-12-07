import { ShieldCheck } from "lucide-react";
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
      <section className="rounded-2xl border border-outline-variant/60 bg-surface-container-lowest p-6 shadow-xs space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-outline-variant/50 pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-fixed/60 text-primary">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <span className="font-label text-xs font-semibold uppercase tracking-wider text-primary-container">
                QR Authenticity Check
              </span>
              <h1 className="font-display text-xl font-bold text-on-surface">
                Prescription verification
              </h1>
            </div>
          </div>
          <Link
            href={getRoleHomePath(session.user.role)}
            className="inline-flex min-h-10 items-center rounded-xl border border-outline-variant/80 bg-surface-container-lowest px-4 py-2 font-label text-xs font-semibold text-on-surface transition-colors hover:bg-surface-container-low"
          >
            Back to workspace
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
          <div className="space-y-4 rounded-2xl border border-outline-variant/60 bg-surface-container-low/50 p-5 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-lg font-bold text-primary tabular-nums">
                {result.prescription.referenceCode}
              </span>
              <span
                className={`rounded-full px-3 py-1 font-label text-xs font-bold uppercase ${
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

            <div className="space-y-1 text-xs text-on-surface-variant">
              <p>
                Patient:{" "}
                <strong className="text-on-surface">
                  {result.prescription.patient.fullName}
                </strong>{" "}
                <span className="font-mono tabular-nums">
                  ({result.prescription.patient.patientCode})
                </span>
              </p>
              <p className="tabular-nums">
                Prescriber:{" "}
                <strong className="text-on-surface">
                  {result.prescription.professional.fullName}
                </strong>{" "}
                &middot; Issued {result.prescription.issuedAt.toISOString().slice(0, 10)}
              </p>
            </div>

            <ul className="space-y-1.5 rounded-xl border border-outline-variant/50 bg-surface-container-lowest p-4 text-xs text-on-surface">
              {result.prescription.items.map((item) => (
                <li key={item.id}>
                  <span className="font-semibold">
                    {item.medicationName} {item.dosage}
                  </span>{" "}
                  &mdash; {item.frequency} ({item.scheduleTimes.join(", ")})
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>
    </div>
  );
}
