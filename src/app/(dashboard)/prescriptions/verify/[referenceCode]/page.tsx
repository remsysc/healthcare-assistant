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
    <div className="space-y-4">
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-teal-700" aria-hidden="true" />
            <h1 className="text-lg font-bold text-slate-900">
              Prescription verification
            </h1>
          </div>
          <Link
            href={getRoleHomePath(session.user.role)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100"
          >
            Back to workspace
          </Link>
        </div>

        {errorMessage || !result ? (
          <div className="rounded-lg border border-red-300 bg-red-50 p-4 text-sm font-medium text-red-900">
            {errorMessage ?? "Prescription not found."}
          </div>
        ) : (
          <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-base font-bold text-slate-900">
                {result.prescription.referenceCode}
              </span>
              <span
                className={`rounded-full px-3 py-1 text-xs font-bold uppercase ${
                  result.prescription.status === "ACTIVE"
                    ? "bg-teal-100 text-teal-900"
                    : result.prescription.status === "REVOKED"
                      ? "bg-red-100 text-red-900"
                      : "bg-slate-200 text-slate-900"
                }`}
              >
                {result.prescription.status}
              </span>
            </div>

            <p className="text-slate-700">
              Patient: <span className="font-semibold">{result.prescription.patient.fullName}</span> (
              {result.prescription.patient.patientCode})
            </p>
            <p className="text-slate-700">
              Prescriber: <span className="font-semibold">{result.prescription.professional.fullName}</span>{" "}
              · Issued {result.prescription.issuedAt.toISOString().slice(0, 10)}
            </p>

            <ul className="list-disc pl-4 text-slate-800 space-y-1">
              {result.prescription.items.map((item) => (
                <li key={item.id}>
                  <span className="font-semibold">
                    {item.medicationName} {item.dosage}
                  </span>{" "}
                  — {item.frequency} ({item.scheduleTimes.join(", ")})
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>
    </div>
  );
}
