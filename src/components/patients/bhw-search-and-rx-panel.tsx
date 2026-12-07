"use client";

import {
  AlertTriangle,
  FileDown,
  Search,
  Send,
  ShieldCheck,
} from "lucide-react";
import { useState, type FormEvent } from "react";

interface SearchPatientItem {
  id: string;
  patientCode: string;
  fullName: string;
  birthDate: string;
  sex: string;
  bloodType: string | null;
  allergies: string[];
  _count: {
    prescriptions: number;
    consultations: number;
  };
}

interface PatientPrescription {
  id: string;
  referenceCode: string;
  status: string;
  issuedAt: string;
  notes: string | null;
  professional: {
    fullName: string;
  };
  items: Array<{
    id: string;
    medicationName: string;
    dosage: string;
    frequency: string;
    scheduleTimes: string[];
  }>;
}

interface PatientReferral {
  id: string;
  reason: string;
  targetFacility: string;
  status: string;
  createdAt: string;
}

interface AdherenceWindowSummary {
  adherenceRate: number;
  takenCount: number;
  totalCount: number;
}

interface SelectedPatientDetail {
  patient: {
    id: string;
    patientCode: string;
    fullName: string;
    birthDate: string;
    sex: string;
    bloodType: string | null;
    allergies: string[];
    chronicConditions: string[];
  };
  prescriptions: PatientPrescription[];
  referrals: PatientReferral[];
  adherence?: {
    adherence7d: AdherenceWindowSummary;
    adherence30d: AdherenceWindowSummary;
  };
}

export function BhwSearchAndRxPanel() {
  const [query, setQuery] = useState("");
  const [matches, setMatches] = useState<SearchPatientItem[]>([]);
  const [selectedDetail, setSelectedDetail] = useState<SelectedPatientDetail | null>(
    null
  );
  const [searchError, setSearchError] = useState<string | null>(null);
  const [searching, setSearching] = useState(false);

  const [targetFacility, setTargetFacility] = useState("");
  const [referralReason, setReferralReason] = useState("");
  const [referralFeedback, setReferralFeedback] = useState<string | null>(null);
  const [submittingReferral, setSubmittingReferral] = useState(false);

  async function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSearchError(null);
    const trimmed = query.trim();
    if (!trimmed) {
      setSearchError("Enter a patient code, full name, or YYYY-MM-DD birth date.");
      return;
    }

    setSearching(true);
    try {
      const response = await fetch(
        `/api/v1/patients?q=${encodeURIComponent(trimmed)}`
      );
      const data = (await response.json()) as {
        patients?: SearchPatientItem[];
        error?: { message?: string };
      };
      if (!response.ok) {
        setSearchError(data.error?.message ?? "Failed to search patients.");
        return;
      }
      setMatches(data.patients ?? []);
      setSelectedDetail(null);
    } catch {
      setSearchError("Network error while searching patient records.");
    } finally {
      setSearching(false);
    }
  }

  async function loadPatientDetail(patientId: string, preserveFeedback = false) {
    setSearchError(null);
    if (!preserveFeedback) {
      setReferralFeedback(null);
    }
    try {
      const response = await fetch(`/api/v1/patients/${patientId}`);
      const data = (await response.json()) as SelectedPatientDetail & {
        error?: { message?: string };
      };
      if (!response.ok) {
        setSearchError(data.error?.message ?? "Unable to load patient record.");
        return;
      }
      setSelectedDetail(data);
    } catch {
      setSearchError("Network error while loading patient record.");
    }
  }

  async function handleCreateReferral(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedDetail) {
      return;
    }
    setReferralFeedback(null);
    setSubmittingReferral(true);

    try {
      const response = await fetch("/api/v1/referrals", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          patientId: selectedDetail.patient.id,
          targetFacility,
          reason: referralReason,
        }),
      });

      const data = (await response.json()) as {
        referral?: PatientReferral;
        error?: { message?: string };
      };

      if (!response.ok || !data.referral) {
        setReferralFeedback(data.error?.message ?? "Unable to create referral.");
        return;
      }

      setTargetFacility("");
      setReferralReason("");
      await loadPatientDetail(selectedDetail.patient.id, true);
      setReferralFeedback("Referral logged.");
    } catch {
      setReferralFeedback("Network error while logging referral.");
    } finally {
      setSubmittingReferral(false);
    }
  }

  async function handleUpdateReferralStatus(
    referralId: string,
    status: "COMPLETED" | "CANCELLED"
  ) {
    if (!selectedDetail) {
      return;
    }
    setReferralFeedback(null);
    try {
      const response = await fetch(`/api/v1/referrals/${referralId}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const data = (await response.json()) as { error?: { message?: string } };
      if (!response.ok) {
        setReferralFeedback(data.error?.message ?? "Unable to update referral.");
        return;
      }
      await loadPatientDetail(selectedDetail.patient.id, true);
      setReferralFeedback(`Referral marked ${status}.`);
    } catch {
      setReferralFeedback("Network error while updating referral.");
    }
  }

  return (
    <section
      id="search-rx"
      className="rounded-2xl border border-outline-variant/60 bg-surface-container-lowest p-6 shadow-xs space-y-5"
    >
      <div className="flex flex-col justify-between gap-3 border-b border-outline-variant/50 pb-4 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-fixed/60 text-primary">
            <Search className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="font-display text-lg font-bold text-on-surface">
              Find Patient Record &amp; Lost Prescriptions
            </h2>
            <p className="text-xs text-on-surface-variant">
              Search by patient code, full name, or YYYY-MM-DD birth date to export PDF
              copies or log referrals.
            </p>
          </div>
        </div>
        <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-surface-container-low px-3 py-1 font-label text-xs font-semibold text-on-surface-variant">
          <ShieldCheck className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
          <span>PHI Access Logged (RA 10173)</span>
        </span>
      </div>

      <form onSubmit={handleSearch} className="flex flex-col gap-3 sm:flex-row">
        <label className="sr-only" htmlFor="bhw-patient-search-input">
          Search patient
        </label>
        <input
          id="bhw-patient-search-input"
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="e.g. BHC-2026-0001, Juan, or 1962-05-14"
          className="min-w-[240px] flex-1 rounded-xl border border-outline-variant/80 bg-surface-container-low/40 px-4 py-3 text-sm text-on-surface placeholder:text-outline focus:border-primary-container focus:bg-surface-container-lowest focus:outline-none focus:ring-2 focus:ring-primary-container/30"
        />
        <button
          type="submit"
          disabled={searching}
          className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-primary-container px-5 py-3 font-label text-sm font-semibold text-on-primary shadow-xs transition-colors hover:bg-primary disabled:opacity-60"
        >
          <Search className="h-4 w-4" aria-hidden="true" />
          <span>{searching ? "Searching..." : "Search"}</span>
        </button>
      </form>

      {searchError ? (
        <p
          role="alert"
          className="rounded-xl border border-error/30 bg-error-container/70 px-4 py-2.5 text-xs font-semibold text-on-error-container"
        >
          {searchError}
        </p>
      ) : null}

      {matches.length > 0 ? (
        <div className="space-y-2.5">
          <p className="font-label text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
            Matching records ({matches.length})
          </p>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {matches.map((match) => (
              <button
                key={match.id}
                type="button"
                onClick={() => void loadPatientDetail(match.id)}
                className="flex items-center justify-between rounded-xl border border-outline-variant/60 bg-surface-container-low/50 p-3.5 text-left transition-colors hover:border-primary-container hover:bg-primary-fixed/20"
              >
                <div>
                  <p className="text-sm font-semibold text-on-surface">{match.fullName}</p>
                  <p className="font-mono text-xs text-on-surface-variant tabular-nums">
                    {match.patientCode} &middot; {match.birthDate.slice(0, 10)}
                  </p>
                </div>
                <span className="rounded-full border border-outline-variant/60 bg-surface-container-lowest px-2.5 py-0.5 font-label text-xs font-semibold text-on-surface tabular-nums">
                  {match._count.prescriptions} Rx
                </span>
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {selectedDetail ? (
        <div className="space-y-5 rounded-2xl border border-outline-variant/60 bg-surface-container-low/40 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-outline-variant/50 pb-4">
            <div>
              <h3 className="font-display text-base font-bold text-on-surface">
                {selectedDetail.patient.fullName} ({selectedDetail.patient.patientCode})
              </h3>
              <p className="mt-0.5 text-xs text-on-surface-variant tabular-nums">
                Birth date: {selectedDetail.patient.birthDate.slice(0, 10)} &middot; Sex:{" "}
                {selectedDetail.patient.sex} &middot; Blood type:{" "}
                {selectedDetail.patient.bloodType ?? "Not recorded"}
              </p>
            </div>
          </div>

          {selectedDetail.patient.allergies.length > 0 ? (
            <div className="flex items-start gap-3 rounded-xl border border-error/25 bg-error-container/70 p-4 text-on-error-container">
              <AlertTriangle
                className="mt-0.5 h-5 w-5 shrink-0 text-error"
                aria-hidden="true"
              />
              <div>
                <p className="font-label text-sm font-semibold">
                  Allergies: {selectedDetail.patient.allergies.join(", ")}
                </p>
                <p className="text-xs">
                  Verify before dispensing or printing analgesics and antibiotics.
                </p>
              </div>
            </div>
          ) : null}

          {selectedDetail.adherence ? (
            <div className="grid gap-3 text-xs sm:grid-cols-2">
              <div className="rounded-xl border border-outline-variant/50 bg-surface-container-lowest p-4">
                <p className="font-label text-xs font-semibold uppercase text-on-surface-variant">
                  7-day medication adherence
                </p>
                <p className="mt-1 font-display text-lg font-bold text-on-surface tabular-nums">
                  {selectedDetail.adherence.adherence7d.adherenceRate}%
                </p>
                <p className="text-on-surface-variant tabular-nums">
                  {selectedDetail.adherence.adherence7d.takenCount} of{" "}
                  {selectedDetail.adherence.adherence7d.totalCount} due doses taken
                </p>
              </div>
              <div className="rounded-xl border border-outline-variant/50 bg-surface-container-lowest p-4">
                <p className="font-label text-xs font-semibold uppercase text-on-surface-variant">
                  30-day medication adherence
                </p>
                <p className="mt-1 font-display text-lg font-bold text-on-surface tabular-nums">
                  {selectedDetail.adherence.adherence30d.adherenceRate}%
                </p>
                <p className="text-on-surface-variant tabular-nums">
                  {selectedDetail.adherence.adherence30d.takenCount} of{" "}
                  {selectedDetail.adherence.adherence30d.totalCount} due doses taken
                </p>
              </div>
            </div>
          ) : null}

          <div className="space-y-3">
            <h4 className="font-label text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
              Stored Prescriptions ({selectedDetail.prescriptions.length})
            </h4>
            {selectedDetail.prescriptions.length === 0 ? (
              <p className="text-xs text-on-surface-variant">No prescriptions recorded.</p>
            ) : (
              <div className="space-y-3">
                {selectedDetail.prescriptions.map((rx) => (
                  <div
                    key={rx.id}
                    className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-outline-variant/60 bg-surface-container-lowest p-4"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-sm font-bold text-on-surface tabular-nums">
                          {rx.referenceCode}
                        </span>
                        <span className="rounded-full bg-primary-fixed px-2.5 py-0.5 font-label text-xs font-semibold text-on-primary-fixed">
                          {rx.status}
                        </span>
                      </div>
                      <p className="text-xs text-on-surface-variant tabular-nums">
                        Prescribed by{" "}
                        <strong className="text-on-surface">
                          {rx.professional.fullName}
                        </strong>{" "}
                        on {rx.issuedAt.slice(0, 10)}
                      </p>
                      <ul className="list-disc space-y-0.5 pl-4 text-xs text-on-surface">
                        {rx.items.map((item) => (
                          <li key={item.id}>
                            <span className="font-semibold">
                              {item.medicationName} {item.dosage}
                            </span>{" "}
                            &mdash; {item.frequency} ({item.scheduleTimes.join(", ")})
                          </li>
                        ))}
                      </ul>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <a
                        href={`/prescriptions/verify/${rx.referenceCode}`}
                        className="inline-flex min-h-10 items-center rounded-xl border border-outline-variant/80 bg-surface-container-lowest px-3.5 py-2 font-label text-xs font-semibold text-on-surface transition-colors hover:bg-surface-container-low"
                      >
                        Verify
                      </a>
                      <a
                        href={`/api/v1/prescriptions/${rx.id}/pdf`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-primary-container px-4 py-2 font-label text-xs font-semibold text-on-primary shadow-xs transition-colors hover:bg-primary"
                      >
                        <FileDown className="h-4 w-4" aria-hidden="true" />
                        <span>Download PDF</span>
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <form
            onSubmit={handleCreateReferral}
            className="space-y-3 rounded-xl border border-outline-variant/60 bg-surface-container-lowest p-4"
          >
            <h4 className="font-label text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
              Log patient referral
            </h4>
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                type="text"
                required
                value={targetFacility}
                onChange={(e) => setTargetFacility(e.target.value)}
                placeholder="Target facility (e.g. City General Hospital)"
                className="rounded-xl border border-outline-variant/80 bg-surface-container-low/40 px-3.5 py-2.5 text-sm text-on-surface placeholder:text-outline focus:border-primary-container focus:bg-surface-container-lowest focus:outline-none"
              />
              <input
                type="text"
                required
                value={referralReason}
                onChange={(e) => setReferralReason(e.target.value)}
                placeholder="Referral reason"
                className="rounded-xl border border-outline-variant/80 bg-surface-container-low/40 px-3.5 py-2.5 text-sm text-on-surface placeholder:text-outline focus:border-primary-container focus:bg-surface-container-lowest focus:outline-none"
              />
            </div>
            <div className="flex items-center justify-between gap-2">
              {referralFeedback ? (
                <p
                  role="status"
                  aria-live="polite"
                  className="text-xs font-semibold text-tertiary"
                >
                  {referralFeedback}
                </p>
              ) : (
                <span />
              )}
              <button
                type="submit"
                disabled={submittingReferral}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-on-surface px-4 py-2 font-label text-xs font-semibold text-surface-container-lowest transition-colors hover:bg-on-surface/90 disabled:opacity-60"
              >
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{submittingReferral ? "Saving..." : "Log referral"}</span>
              </button>
            </div>

            {selectedDetail.referrals.length > 0 ? (
              <ul className="divide-y divide-outline-variant/50 border-t border-outline-variant/50 pt-2 text-xs text-on-surface-variant">
                {selectedDetail.referrals.map((ref) => (
                  <li
                    key={ref.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-2.5"
                  >
                    <div>
                      <span className="font-semibold text-on-surface">
                        {ref.targetFacility}
                      </span>{" "}
                      <span
                        className={`ml-1 inline-flex rounded-full px-2 py-0.5 font-label text-xs font-semibold ${
                          ref.status === "COMPLETED"
                            ? "bg-tertiary-fixed text-on-tertiary-fixed"
                            : ref.status === "CANCELLED"
                              ? "bg-error-container text-on-error-container"
                              : "bg-secondary-fixed text-on-secondary-fixed"
                        }`}
                      >
                        {ref.status}
                      </span>
                      <p className="mt-0.5 text-on-surface-variant">{ref.reason}</p>
                    </div>
                    {ref.status === "OPEN" ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            void handleUpdateReferralStatus(ref.id, "COMPLETED")
                          }
                          className="min-h-8 rounded-lg bg-tertiary-fixed px-2.5 py-1 font-label text-xs font-semibold text-on-tertiary-fixed hover:bg-tertiary-fixed/80"
                        >
                          Mark completed
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void handleUpdateReferralStatus(ref.id, "CANCELLED")
                          }
                          className="min-h-8 rounded-lg border border-error-container bg-error-container/70 px-2.5 py-1 font-label text-xs font-semibold text-on-error-container hover:bg-error-container"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : null}
          </form>
        </div>
      ) : null}
    </section>
  );
}
