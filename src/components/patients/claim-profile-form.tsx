"use client";

import { AlertCircle, KeyRound, Link2 } from "lucide-react";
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
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="flex items-start gap-3.5 border-b border-outline-variant/50 pb-4">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-fixed/60 text-primary">
          <KeyRound className="h-5 w-5" aria-hidden="true" />
        </div>
        <div>
          <h2 className="font-display text-lg font-bold text-on-surface">
            Claim Walk-In Record
          </h2>
          <p className="mt-0.5 text-xs leading-relaxed text-on-surface-variant">
            Enter the patient code and 8-character one-time claim code issued by a
            Barangay Health Worker.
          </p>
        </div>
      </div>

      {errorMessage ? (
        <div
          role="alert"
          aria-live="polite"
          className="flex items-start gap-2.5 rounded-xl border border-error/30 bg-error-container/70 p-3.5 text-xs font-semibold text-on-error-container"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-error" aria-hidden="true" />
          <span>{errorMessage}</span>
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label
            htmlFor="claim-patient-code"
            className="block font-label text-xs font-semibold text-on-surface"
          >
            Patient code
          </label>
          <input
            id="claim-patient-code"
            type="text"
            required
            value={patientCode}
            onChange={(e) => setPatientCode(e.target.value)}
            placeholder="BHC-2026-0002"
            className="w-full rounded-xl border border-outline-variant/80 bg-surface-container-low/40 px-3.5 py-2.5 font-mono text-sm uppercase text-on-surface tabular-nums focus:border-primary-container focus:bg-surface-container-lowest focus:outline-none focus:ring-2 focus:ring-primary-container/30"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="claim-code-input"
            className="block font-label text-xs font-semibold text-on-surface"
          >
            8-character claim code
          </label>
          <input
            id="claim-code-input"
            type="text"
            required
            value={claimCode}
            onChange={(e) => setClaimCode(e.target.value)}
            placeholder="ABCD1234"
            className="w-full rounded-xl border border-outline-variant/80 bg-surface-container-low/40 px-3.5 py-2.5 font-mono text-sm uppercase tracking-wider text-on-surface tabular-nums focus:border-primary-container focus:bg-surface-container-lowest focus:outline-none focus:ring-2 focus:ring-primary-container/30"
          />
        </div>
      </div>

      <button
        type="submit"
        disabled={pending}
        className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary-container px-5 py-3 font-label text-sm font-semibold text-on-primary shadow-xs transition-colors hover:bg-primary disabled:cursor-not-allowed disabled:opacity-60"
      >
        <Link2 className="h-4 w-4" aria-hidden="true" />
        <span>{pending ? "Linking record..." : "Claim patient record"}</span>
      </button>
    </form>
  );
}
