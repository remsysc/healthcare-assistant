"use client";

import { Calendar, FileDown, FileText, User } from "lucide-react";
import { useEffect, useState } from "react";
import { ApiClientError, apiGet } from "@/lib/api-client";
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
        const data = await apiGet<{ prescriptions?: CitizenPrescription[] }>(
          "/api/v1/prescriptions?mine=true",
          "Unable to load prescriptions."
        );
        if (!active) {
          return;
        }
        const list = data.prescriptions ?? [];
        setPrescriptions(list);
        await saveCitizenOfflineSnapshot(userId, { prescriptions: list });
      } catch (err) {
        if (err instanceof ApiClientError) {
          if (active) {
            setError(err.message);
          }
          return;
        }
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
        <div className="space-y-3" aria-busy="true">
          <div className="h-36 animate-pulse rounded-xl bg-surface-container-high/70" />
        </div>
      ) : error ? (
        <p role="alert" className="text-xs font-semibold text-error">
          {error}
        </p>
      ) : prescriptions.length === 0 ? (
        <p className="rounded-xl bg-surface-container-low/60 p-4 text-xs text-on-surface-variant">
          No prescriptions recorded yet.
        </p>
      ) : (
        <div className="divide-y divide-outline-variant/50">
          {prescriptions.map((rx) => (
            <div key={rx.id} className="space-y-3.5 py-4 first:pt-0 last:pb-0">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="font-mono text-xs font-bold text-primary tabular-nums">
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
                <span className="inline-flex shrink-0 items-center rounded-full bg-tertiary-fixed px-2.5 py-0.5 font-label text-xs font-semibold text-on-tertiary-fixed">
                  {rx.status}
                </span>
              </div>

              <ul className="space-y-1.5 rounded-xl bg-surface-container-low/60 p-3.5 text-xs text-on-surface">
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
