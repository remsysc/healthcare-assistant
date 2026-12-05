"use client";

import { AlertCircle, KeyRound } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

interface ErrorPayload {
  error?: {
    message?: string;
  };
}

export function ClaimProfileForm() {
  const router = useRouter();
  const [patientCode, setPatientCode] = useState("");
  const [claimCode, setClaimCode] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setPending(true);

    try {
      const response = await fetch("/api/v1/patients/claim", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ patientCode, claimCode }),
      });

      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as ErrorPayload;
        setErrorMessage(body.error?.message ?? "Unable to claim patient profile");
        return;
      }

      router.refresh();
    } catch {
      setErrorMessage("Network error while claiming patient profile");
    } finally {
      setPending(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="mt-4 space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-4"
    >
      <div className="flex items-center gap-2">
        <KeyRound className="h-4 w-4 text-teal-700" aria-hidden="true" />
        <h2 className="text-sm font-bold text-slate-900">Link your walk-in patient record</h2>
      </div>
      <p className="text-xs text-slate-600">
        Enter the patient code and 8-character one-time claim code issued by a Barangay Health
        Worker.
      </p>

      {errorMessage ? (
        <div
          role="alert"
          aria-live="polite"
          className="flex items-start gap-2 rounded-lg border border-red-300 bg-red-50 p-3 text-xs font-medium text-red-900"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" aria-hidden="true" />
          <span>{errorMessage}</span>
        </div>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <label htmlFor="claim-patient-code" className="block text-xs font-semibold text-slate-800">
            Patient code
          </label>
          <input
            id="claim-patient-code"
            type="text"
            required
            value={patientCode}
            onChange={(e) => setPatientCode(e.target.value)}
            placeholder="BHC-2026-0002"
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-mono text-sm uppercase text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
          />
        </div>

        <div className="space-y-1">
          <label htmlFor="claim-code-input" className="block text-xs font-semibold text-slate-800">
            8-character claim code
          </label>
          <input
            id="claim-code-input"
            type="text"
            required
            value={claimCode}
            onChange={(e) => setClaimCode(e.target.value)}
            placeholder="ABCD1234"
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-mono text-sm uppercase tracking-wider text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
          />
        </div>
      </div>

      <button
        type="submit"
        disabled={pending}
        className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-60"
      >
        <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
        <span>{pending ? "Linking record..." : "Claim patient record"}</span>
      </button>
    </form>
  );
}
