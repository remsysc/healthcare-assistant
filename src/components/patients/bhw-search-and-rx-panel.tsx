"use client";

import { AlertTriangle, FileDown, FileText, Search, Send } from "lucide-react";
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

  return (
    <section
      id="search-rx"
      className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-4"
    >
      <div className="flex items-center gap-2">
        <FileText className="h-5 w-5 text-teal-700" aria-hidden="true" />
        <div>
          <h2 className="text-base font-bold text-slate-900">
            Lost prescription search & referrals
          </h2>
          <p className="text-xs text-slate-600">
            Search by patient code, full name, or YYYY-MM-DD birth date to export PDF
            copies or log referrals.
          </p>
        </div>
      </div>

      <form onSubmit={handleSearch} className="flex flex-wrap gap-2">
        <label className="sr-only" htmlFor="bhw-patient-search-input">
          Search patient
        </label>
        <input
          id="bhw-patient-search-input"
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="e.g. BHC-2026-0001, Juan, or 1962-05-14"
          className="min-w-[240px] flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus-visible:outline-2 focus-visible:outline-teal-700"
        />
        <button
          type="submit"
          disabled={searching}
          className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white transition hover:bg-teal-800 disabled:opacity-60"
        >
          <Search className="h-4 w-4" aria-hidden="true" />
          <span>{searching ? "Searching..." : "Search"}</span>
        </button>
      </form>

      {searchError ? (
        <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800">
          {searchError}
        </p>
      ) : null}

      {matches.length > 0 ? (
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase text-slate-600">
            Matching records ({matches.length})
          </p>
          <div className="grid gap-2 sm:grid-cols-2">
            {matches.map((match) => (
              <button
                key={match.id}
                type="button"
                onClick={() => void loadPatientDetail(match.id)}
                className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 p-3 text-left transition hover:border-teal-500 hover:bg-teal-50/40"
              >
                <div>
                  <p className="text-sm font-semibold text-slate-900">{match.fullName}</p>
                  <p className="font-mono text-xs text-slate-600">
                    {match.patientCode} · {match.birthDate.slice(0, 10)}
                  </p>
                </div>
                <span className="rounded-full border border-slate-300 bg-white px-2.5 py-0.5 text-xs font-semibold text-slate-800">
                  {match._count.prescriptions} Rx
                </span>
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {selectedDetail ? (
        <div className="space-y-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                {selectedDetail.patient.fullName} ({selectedDetail.patient.patientCode})
              </h3>
              <p className="text-xs text-slate-600">
                Birth date: {selectedDetail.patient.birthDate.slice(0, 10)} · Sex:{" "}
                {selectedDetail.patient.sex} · Blood type:{" "}
                {selectedDetail.patient.bloodType ?? "Not recorded"}
              </p>
            </div>
          </div>

          {selectedDetail.patient.allergies.length > 0 ? (
            <div className="flex items-start gap-2 rounded-lg border border-red-300 bg-red-50 p-3 text-red-900">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" aria-hidden="true" />
              <p className="text-xs font-semibold">
                Allergies: {selectedDetail.patient.allergies.join(", ")}
              </p>
            </div>
          ) : null}

          {selectedDetail.adherence ? (
            <div className="grid gap-2 sm:grid-cols-2 text-xs">
              <div className="rounded-lg border border-slate-200 bg-white p-3">
                <p className="font-semibold uppercase text-slate-600">
                  7-day medication adherence
                </p>
                <p className="mt-1 text-base font-bold text-slate-900">
                  {selectedDetail.adherence.adherence7d.adherenceRate}%
                </p>
                <p className="text-slate-600">
                  {selectedDetail.adherence.adherence7d.takenCount} of{" "}
                  {selectedDetail.adherence.adherence7d.totalCount} due doses taken
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-white p-3">
                <p className="font-semibold uppercase text-slate-600">
                  30-day medication adherence
                </p>
                <p className="mt-1 text-base font-bold text-slate-900">
                  {selectedDetail.adherence.adherence30d.adherenceRate}%
                </p>
                <p className="text-slate-600">
                  {selectedDetail.adherence.adherence30d.takenCount} of{" "}
                  {selectedDetail.adherence.adherence30d.totalCount} due doses taken
                </p>
              </div>
            </div>
          ) : null}

          <div className="space-y-2">
            <h4 className="text-xs font-bold uppercase text-slate-700">
              Prescriptions ({selectedDetail.prescriptions.length})
            </h4>
            {selectedDetail.prescriptions.length === 0 ? (
              <p className="text-xs text-slate-600">No prescriptions recorded.</p>
            ) : (
              <div className="space-y-2">
                {selectedDetail.prescriptions.map((rx) => (
                  <div
                    key={rx.id}
                    className="flex flex-wrap items-start justify-between gap-3 rounded-lg border border-slate-200 bg-white p-3"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-slate-900">
                          {rx.referenceCode}
                        </span>
                        <span className="rounded bg-teal-50 px-2 py-0.5 text-[11px] font-semibold text-teal-800">
                          {rx.status}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600">
                        Prescribed by {rx.professional.fullName} on {rx.issuedAt.slice(0, 10)}
                      </p>
                      <ul className="list-disc pl-4 text-xs text-slate-800">
                        {rx.items.map((item) => (
                          <li key={item.id}>
                            {item.medicationName} {item.dosage} — {item.frequency} (
                            {item.scheduleTimes.join(", ")})
                          </li>
                        ))}
                      </ul>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <a
                        href={`/prescriptions/verify/${rx.referenceCode}`}
                        className="inline-flex items-center rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 transition hover:bg-slate-100"
                      >
                        Verify
                      </a>
                      <a
                        href={`/api/v1/prescriptions/${rx.id}/pdf`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-lg border border-teal-700 bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-teal-800"
                      >
                        <FileDown className="h-3.5 w-3.5" aria-hidden="true" />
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
            className="space-y-2.5 rounded-lg border border-slate-200 bg-white p-3.5"
          >
            <h4 className="text-xs font-bold uppercase text-slate-700">
              Log patient referral
            </h4>
            <div className="grid gap-2 sm:grid-cols-2">
              <input
                type="text"
                required
                value={targetFacility}
                onChange={(e) => setTargetFacility(e.target.value)}
                placeholder="Target facility (e.g. City General Hospital)"
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-900"
              />
              <input
                type="text"
                required
                value={referralReason}
                onChange={(e) => setReferralReason(e.target.value)}
                placeholder="Referral reason"
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-900"
              />
            </div>
            <div className="flex items-center justify-between gap-2">
              {referralFeedback ? (
                <p className="text-xs font-medium text-teal-800">{referralFeedback}</p>
              ) : (
                <span />
              )}
              <button
                type="submit"
                disabled={submittingReferral}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:opacity-60"
              >
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{submittingReferral ? "Saving..." : "Log referral"}</span>
              </button>
            </div>

            {selectedDetail.referrals.length > 0 ? (
              <ul className="space-y-1 border-t border-slate-200 pt-2 text-xs text-slate-700">
                {selectedDetail.referrals.map((ref) => (
                  <li key={ref.id}>
                    <span className="font-semibold">{ref.targetFacility}</span> ({ref.status}):{" "}
                    {ref.reason}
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
