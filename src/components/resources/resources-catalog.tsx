"use client";

import {
  AlertCircle,
  CheckCircle2,
  PhoneCall,
  Printer,
  Search,
  ShieldCheck,
} from "lucide-react";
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

function getCategoryBadge(category: string): string {
  if (category === "CPR") {
    return "bg-primary-fixed text-on-primary-fixed";
  }
  if (category === "EMERGENCY_RESPONSE") {
    return "bg-error-container text-on-error-container";
  }
  if (category === "FIRST_AID") {
    return "bg-secondary-fixed text-on-secondary-fixed";
  }
  return "bg-surface-container-high text-on-surface-variant";
}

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
    <div className="space-y-6">
      <div className="flex flex-col gap-5">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
          <div>
            <span className="font-label text-xs font-semibold uppercase tracking-wider text-tertiary">
              Offline Emergency Library
            </span>
            <h1 className="mt-1 font-display text-2xl font-bold text-on-surface">
              First Aid, CPR &amp; Emergency Guides
            </h1>
            <p className="mt-1 text-sm text-on-surface-variant">
              Step-by-step protocols aligned with DOH and AHA standards&mdash;available anytime, even offline.
            </p>
          </div>
          <div className="relative w-full sm:w-80">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-outline"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search guides, symptoms..."
              aria-label="Filter educational guides"
              className="w-full rounded-xl border border-outline-variant/80 bg-surface-container-lowest py-2.5 pl-10 pr-4 text-sm text-on-surface placeholder:text-outline shadow-xs focus:border-primary-container focus:outline-none focus:ring-2 focus:ring-primary-container/30"
            />
          </div>
        </div>

        <div
          role="tablist"
          aria-label="Guide categories"
          className="flex flex-wrap items-center gap-2"
        >
          {CATEGORIES.map((cat) => {
            const active = category === cat;
            return (
              <button
                key={cat}
                role="tab"
                aria-selected={active}
                type="button"
                onClick={() => setCategory(cat)}
                className={`min-h-10 rounded-full px-4 py-2 font-label text-xs font-semibold transition-colors ${
                  active
                    ? "bg-primary-container text-on-primary shadow-xs"
                    : "border border-outline-variant/70 bg-surface-container-lowest text-on-surface-variant hover:border-primary-container hover:text-primary"
                }`}
              >
                {cat === "ALL" ? "All Guides" : cat.replace("_", " ")}
              </button>
            );
          })}
        </div>
      </div>

      {error ? (
        <p
          role="alert"
          className="rounded-xl border border-error/30 bg-error-container/70 px-4 py-3 text-xs font-semibold text-on-error-container"
        >
          {error}
        </p>
      ) : null}

      {loading ? (
        <p className="text-xs text-on-surface-variant">Loading guides...</p>
      ) : resources.length === 0 ? (
        <p className="rounded-2xl border border-outline-variant/60 bg-surface-container-lowest p-6 text-xs text-on-surface-variant">
          No guides match the current filter.
        </p>
      ) : (
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          <section
            aria-label="Available guides"
            className="space-y-3 lg:col-span-4"
          >
            <div className="flex items-center justify-between px-1">
              <h2 className="font-label text-xs font-semibold uppercase tracking-wider text-on-surface-variant tabular-nums">
                Offline Library ({resources.length})
              </h2>
              <span className="font-label text-xs font-semibold text-tertiary">
                Cached
              </span>
            </div>

            {resources.map((res) => {
              const isSelected = selected?.slug === res.slug;
              return (
                <button
                  key={res.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setSelectedSlug(res.slug)}
                  className={`w-full rounded-2xl bg-surface-container-lowest p-5 text-left shadow-xs transition-all ${
                    isSelected
                      ? "border-2 border-primary-container"
                      : "border border-outline-variant/60 hover:border-primary-container"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span
                      className={`inline-flex items-center rounded-full px-2.5 py-0.5 font-label text-xs font-semibold ${getCategoryBadge(
                        res.category
                      )}`}
                    >
                      {res.category.replace("_", " ")}
                    </span>
                    <span className="inline-flex items-center gap-1 font-label text-xs font-semibold text-tertiary">
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Offline</span>
                    </span>
                  </div>
                  <h3 className="mt-3 font-display text-base font-bold text-on-surface">
                    {res.title}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-on-surface-variant">
                    {res.summary}
                  </p>
                </button>
              );
            })}
          </section>

          {selected ? (
            <section
              aria-label="Step-by-step guide viewer"
              className="rounded-2xl border border-outline-variant/60 bg-surface-container-lowest p-6 shadow-xs space-y-6 sm:p-7 lg:col-span-8"
            >
              <div className="flex flex-col justify-between gap-4 rounded-2xl bg-error p-5 text-on-error sm:flex-row sm:items-center">
                <div className="flex items-center gap-3.5">
                  <AlertCircle className="h-6 w-6 shrink-0" aria-hidden="true" />
                  <div>
                    <p className="font-display text-base font-bold">
                      Call 911 or Cabuyao Emergency Hotline immediately
                    </p>
                    <p className="text-xs text-on-error/90">
                      Do not delay emergency dispatch while starting first-aid steps.
                    </p>
                  </div>
                </div>
                <a
                  href="tel:911"
                  className="inline-flex min-h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-surface-container-lowest px-4 py-2 font-label text-xs font-semibold text-error shadow-xs transition-colors hover:bg-error-container"
                >
                  <PhoneCall className="h-4 w-4" aria-hidden="true" />
                  <span>Call 911</span>
                </a>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-outline-variant/50 pb-5">
                <div>
                  <div className="mb-1.5 flex items-center gap-2.5">
                    <span
                      className={`inline-flex items-center rounded-full px-2.5 py-0.5 font-label text-xs font-semibold ${getCategoryBadge(
                        selected.category
                      )}`}
                    >
                      {selected.category.replace("_", " ")}
                    </span>
                    <span className="inline-flex items-center gap-1 font-label text-xs font-semibold text-tertiary">
                      <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>DOH &amp; AHA Aligned</span>
                    </span>
                  </div>
                  <h2 className="font-display text-xl font-bold text-on-surface">
                    {selected.title}
                  </h2>
                  <p className="mt-1 text-sm text-on-surface-variant">
                    {selected.summary}
                  </p>
                </div>
              </div>

              <ol className="space-y-4">
                {selected.stepsJson.map((step) => (
                  <li
                    key={step.step}
                    className="flex items-start gap-4 rounded-2xl border border-outline-variant/50 bg-surface-container-low/60 p-5"
                  >
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-container font-display text-base font-bold text-on-primary tabular-nums">
                      {step.step}
                    </div>
                    <div className="min-w-0 flex-1">
                      <h3 className="font-display text-base font-semibold text-on-surface">
                        Step {step.step}: {step.title}
                      </h3>
                      <p className="mt-1 text-sm leading-relaxed text-on-surface-variant">
                        {step.detail}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-outline-variant/50 pt-4">
                <span className="text-xs text-on-surface-variant">
                  Verified clinical reference &bull; Cabuyao City Health Office
                </span>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-outline-variant/80 bg-surface-container-lowest px-4 py-2 font-label text-xs font-semibold text-on-surface transition-colors hover:bg-surface-container-low"
                >
                  <Printer className="h-4 w-4" aria-hidden="true" />
                  <span>Print Guide</span>
                </button>
              </div>
            </section>
          ) : null}
        </div>
      )}
    </div>
  );
}
