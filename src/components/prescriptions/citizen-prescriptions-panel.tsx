"use client";

import { Calendar, FileDown, FileText, User } from "lucide-react";
import { useEffect, useState } from "react";
import {
  readCitizenOfflineSnapshot,
  saveCitizenOfflineSnapshot,
} from "@/lib/offline-cache";

interface CitizenPrescription {
  id: string;
  referenceCode: string;
  status: string;
  issuedAt: string;
  expiresAt: string | null;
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
    instructions: string | null;
  }>;
}

export function CitizenPrescriptionsPanel({ userId }: { userId: string }) {
  const [prescriptions, setPrescriptions] = useState<CitizenPrescription[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const response = await fetch("/api/v1/prescriptions?mine=true");
        const data = (await response.json()) as {
          prescriptions?: CitizenPrescription[];
          error?: { message?: string };
        };
        if (!active) {
          return;
        }
        if (!response.ok) {
          setError(data.error?.message ?? "Unable to load prescriptions.");
          return;
        }
        const list = data.prescriptions ?? [];
        setPrescriptions(list);
        await saveCitizenOfflineSnapshot(userId, { prescriptions: list });
      } catch {
        const cached = await readCitizenOfflineSnapshot(userId);
        if (active && Array.isArray(cached?.prescriptions)) {
          setPrescriptions(cached.prescriptions as CitizenPrescription[]);
          setError(null);
        } else if (active) {
          setError("Network error while loading prescriptions.");
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [userId]);

  return (
    <section
      id="prescriptions"
      className="rounded-2xl border border-outline-variant/60 bg-surface-container-lowest p-6 shadow-xs space-y-5"
    >
      <div className="flex items-center justify-between gap-2 border-b border-outline-variant/50 pb-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-fixed/60 text-primary">
            <FileText className="h-5 w-5" aria-hidden="true" />
          </div>
          <h2 className="font-display text-lg font-bold text-on-surface">
            Active Prescriptions
          </h2>
        </div>
        <span className="inline-flex items-center rounded-full bg-primary-fixed px-3 py-1 font-label text-xs font-semibold text-on-primary-fixed tabular-nums">
          {prescriptions.length} Total
        </span>
      </div>

      {loading ? (
        <p className="text-xs text-on-surface-variant">Loading prescriptions...</p>
      ) : error ? (
        <p role="alert" className="text-xs font-semibold text-error">
          {error}
        </p>
      ) : prescriptions.length === 0 ? (
        <p className="rounded-xl border border-outline-variant/50 bg-surface-container-low/50 p-4 text-xs text-on-surface-variant">
          No prescriptions recorded yet.
        </p>
      ) : (
        <div className="space-y-4">
          {prescriptions.map((rx) => (
            <div
              key={rx.id}
              className="rounded-2xl border border-outline-variant/50 bg-surface-container-low/50 p-5 space-y-3.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="font-label text-xs font-semibold text-primary tabular-nums">
                    {rx.referenceCode}
                  </span>
                  <div className="mt-1 space-y-1 text-xs text-on-surface-variant">
                    <p className="flex items-center gap-1.5">
                      <User className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        Prescriber:{" "}
                        <strong className="text-on-surface">
                          {rx.professional.fullName}
                        </strong>
                      </span>
                    </p>
                    <p className="flex items-center gap-1.5 tabular-nums">
                      <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Issued: {rx.issuedAt.slice(0, 10)}</span>
                    </p>
                  </div>
                </div>
                <span className="inline-flex items-center rounded-full bg-tertiary-fixed px-2.5 py-0.5 font-label text-xs font-semibold text-on-tertiary-fixed">
                  {rx.status}
                </span>
              </div>

              <ul className="space-y-1.5 rounded-xl border border-outline-variant/50 bg-surface-container-lowest p-3 text-xs text-on-surface">
                {rx.items.map((item) => (
                  <li key={item.id}>
                    <span className="font-semibold">
                      {item.medicationName} {item.dosage}
                    </span>{" "}
                    <span className="text-on-surface-variant">
                      &mdash; {item.frequency} ({item.scheduleTimes.join(", ")})
                      {item.instructions ? ` · ${item.instructions}` : ""}
                    </span>
                  </li>
                ))}
              </ul>

              <a
                href={`/api/v1/prescriptions/${rx.id}/pdf`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary-container px-4 py-2.5 font-label text-sm font-semibold text-on-primary shadow-xs transition-colors hover:bg-primary"
              >
                <FileDown className="h-4 w-4" aria-hidden="true" />
                <span>PDF Copy</span>
              </a>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
