"use client";

import { BookOpenCheck, Search } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

interface ResourceStep {
  step: number;
  title: string;
  detail: string;
}

export interface ResourceRecord {
  id: string;
  slug: string;
  category: string;
  title: string;
  summary: string;
  stepsJson: ResourceStep[];
  isPublished: boolean;
}

const CATEGORIES = [
  "ALL",
  "FIRST_AID",
  "CPR",
  "EMERGENCY_RESPONSE",
  "GENERAL",
] as const;

export function ResourcesCatalog() {
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>("ALL");
  const [query, setQuery] = useState("");
  const [resources, setResources] = useState<ResourceRecord[]>([]);
  const [selectedSlug, setSelectedSlug] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadResources = useCallback(async () => {
    setError(null);
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (category !== "ALL") {
        params.set("category", category);
      }
      if (query.trim()) {
        params.set("q", query.trim());
      }
      const qs = params.toString();
      const response = await fetch(`/api/v1/resources${qs ? `?${qs}` : ""}`);
      const data = (await response.json()) as {
        resources?: ResourceRecord[];
        error?: { message?: string };
      };
      if (!response.ok) {
        setError(data.error?.message ?? "Unable to load educational guides.");
        return;
      }
      const list = data.resources ?? [];
      setResources(list);
      if (list.length > 0 && !list.some((r) => r.slug === selectedSlug)) {
        setSelectedSlug(list[0]?.slug ?? null);
      }
    } catch {
      setError("Network error while loading educational guides.");
    } finally {
      setLoading(false);
    }
  }, [category, query, selectedSlug]);

  useEffect(() => {
    void loadResources();
  }, [loadResources]);

  const selected =
    resources.find((r) => r.slug === selectedSlug) ?? resources[0] ?? null;

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <BookOpenCheck className="h-5 w-5 text-teal-700" aria-hidden="true" />
          <div>
            <h1 className="text-lg font-bold text-slate-900">
              First Aid, CPR & Emergency Guides
            </h1>
            <p className="text-xs text-slate-600">
              Verified step-by-step clinical and emergency response procedures.
            </p>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategory(cat)}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              category === cat
                ? "bg-teal-700 text-white"
                : "border border-slate-300 bg-white text-slate-800 hover:bg-slate-100"
            }`}
          >
            {cat.replace("_", " ")}
          </button>
        ))}

        <div className="relative ml-auto flex min-w-[220px] items-center">
          <Search
            className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-slate-500"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter guides..."
            aria-label="Filter educational guides"
            className="w-full rounded-lg border border-slate-300 py-1.5 pl-8 pr-3 text-xs text-slate-900"
          />
        </div>
      </div>

      {error ? (
        <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800">
          {error}
        </p>
      ) : null}

      {loading ? (
        <p className="text-xs text-slate-600">Loading guides...</p>
      ) : resources.length === 0 ? (
        <p className="text-xs text-slate-600">No guides match the current filter.</p>
      ) : (
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="space-y-2">
            {resources.map((res) => (
              <button
                key={res.id}
                type="button"
                onClick={() => setSelectedSlug(res.slug)}
                className={`w-full rounded-lg border p-3 text-left transition ${
                  selected?.slug === res.slug
                    ? "border-teal-700 bg-teal-50"
                    : "border-slate-200 bg-slate-50 hover:bg-slate-100"
                }`}
              >
                <span className="text-[10px] font-bold uppercase tracking-wide text-teal-800">
                  {res.category.replace("_", " ")}
                </span>
                <p className="mt-0.5 text-sm font-bold text-slate-900">{res.title}</p>
                <p className="mt-0.5 text-xs text-slate-600">{res.summary}</p>
              </button>
            ))}
          </div>

          {selected ? (
            <div className="lg:col-span-2 rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
              <div>
                <span className="rounded bg-teal-100 px-2 py-0.5 text-[11px] font-bold uppercase text-teal-900">
                  {selected.category.replace("_", " ")}
                </span>
                <h2 className="mt-1.5 text-base font-bold text-slate-900">
                  {selected.title}
                </h2>
                <p className="text-xs text-slate-600">{selected.summary}</p>
              </div>
              <ol className="space-y-2">
                {selected.stepsJson.map((step) => (
                  <li
                    key={step.step}
                    className="rounded-lg border border-slate-200 bg-white p-3 text-xs"
                  >
                    <p className="font-bold text-slate-900">
                      Step {step.step}: {step.title}
                    </p>
                    <p className="mt-1 text-slate-700">{step.detail}</p>
                  </li>
                ))}
              </ol>
            </div>
          ) : null}
        </div>
      )}
    </section>
  );
}
