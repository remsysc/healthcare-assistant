"use client";

import { FileDown, FileText } from "lucide-react";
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
      className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-3"
    >
      <div className="flex items-center gap-2">
        <FileText className="h-5 w-5 text-teal-700" aria-hidden="true" />
        <h2 className="text-base font-bold text-slate-900">My prescriptions</h2>
      </div>

      {loading ? (
        <p className="text-xs text-slate-600">Loading prescriptions...</p>
      ) : error ? (
        <p className="text-xs font-medium text-red-700">{error}</p>
      ) : prescriptions.length === 0 ? (
        <p className="text-xs text-slate-600">No prescriptions recorded yet.</p>
      ) : (
        <div className="space-y-3">
          {prescriptions.map((rx) => (
            <div
              key={rx.id}
              className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 space-y-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold text-slate-900">
                    {rx.referenceCode}
                  </span>
                  <span className="rounded bg-teal-100 px-2 py-0.5 text-[11px] font-semibold text-teal-900">
                    {rx.status}
                  </span>
                  <span className="text-xs text-slate-600">
                    {rx.issuedAt.slice(0, 10)} · {rx.professional.fullName}
                  </span>
                </div>
                <a
                  href={`/api/v1/prescriptions/${rx.id}/pdf`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-teal-800"
                >
                  <FileDown className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>PDF Copy</span>
                </a>
              </div>
              <ul className="list-disc pl-4 text-xs text-slate-800 space-y-0.5">
                {rx.items.map((item) => (
                  <li key={item.id}>
                    <span className="font-semibold">
                      {item.medicationName} {item.dosage}
                    </span>{" "}
                    — {item.frequency} ({item.scheduleTimes.join(", ")})
                    {item.instructions ? ` · ${item.instructions}` : ""}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
