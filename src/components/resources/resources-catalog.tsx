"use client";

import {
  AlertCircle,
  PhoneCall,
  Printer,
  RotateCcw,
  Search,
  ShieldCheck,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { apiGet, getErrorMessage } from "@/lib/api-client";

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

const CATEGORY_LABELS: Record<string, string> = {
  ALL: "All Guides",
  FIRST_AID: "First Aid",
  CPR: "CPR",
  EMERGENCY_RESPONSE: "Emergency Response",
  GENERAL: "General",
};

function formatCategoryLabel(category: string): string {
  return CATEGORY_LABELS[category] ?? category.replaceAll("_", " ");
}

function getCategoryBadge(category: string): string {
  if (category === "CPR") {
    return "bg-primary-fixed text-on-primary-fixed border border-primary-fixed-dim";
  }
  if (category === "EMERGENCY_RESPONSE") {
    return "bg-error-container text-on-error-container border border-error/20";
  }
  if (category === "FIRST_AID") {
    return "bg-secondary-fixed text-on-secondary-fixed border border-secondary-fixed-dim";
  }
  return "bg-surface-container-high text-on-surface-variant border border-outline-variant/60";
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
      const data = await apiGet<{ resources?: ResourceRecord[] }>(
        `/api/v1/resources${qs ? `?${qs}` : ""}`,
        "Unable to load educational guides."
      );
      const list = data.resources ?? [];
      setResources(list);
      setSelectedSlug((prev) =>
        list.some((r) => r.slug === prev) ? prev : (list[0]?.slug ?? null)
      );
    } catch (err) {
      setError(
        getErrorMessage(err, "Network error while loading educational guides.")
      );
    } finally {
      setLoading(false);
    }
  }, [category, query]);

  useEffect(() => {
    void loadResources();
  }, [loadResources]);

  const selected =
    resources.find((r) => r.slug === selectedSlug) ?? resources[0] ?? null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-5 print:hidden">
        <div className="flex flex-col justify-between gap-4 border-b border-outline-variant/75 pb-6 lg:flex-row lg:items-end">
          <div>
            <span className="font-label text-xs font-bold uppercase tracking-[0.16em] text-tertiary">
              Public Emergency Field Manual
            </span>
            <h1 className="mt-1.5 font-display text-3xl font-semibold text-on-surface sm:text-4xl">
              First Aid, CPR &amp; Emergency Guides
            </h1>
            <p className="mt-1.5 text-sm text-on-surface-variant">
              Step-by-step protocols aligned with DOH and AHA standards&mdash;free
              for Barangay San Isidro residents.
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
              className="min-h-11 w-full rounded-xl border border-outline-variant bg-surface-container-lowest py-2.5 pl-10 pr-4 text-sm text-on-surface placeholder:text-outline shadow-xs focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/25"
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
                className={`min-h-11 rounded-full px-4 py-2 font-label text-xs font-bold transition-colors ${
                  active
                    ? "bg-primary-container text-on-primary shadow-xs"
                    : "border border-outline-variant/80 bg-surface-container-lowest text-on-surface-variant hover:border-primary hover:text-primary"
                }`}
              >
                {formatCategoryLabel(cat)}
              </button>
            );
          })}
        </div>
      </div>

      {error ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-error/30 border-l-4 border-l-error bg-error-container/75 px-4 py-3 text-xs font-bold text-on-error-container"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={() => void loadResources()}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-surface-container-lowest px-3 py-1.5 font-label text-xs font-bold text-error hover:bg-error-container"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Retry</span>
          </button>
        </div>
      ) : null}

      {loading ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12" aria-busy="true">
          <div className="space-y-3 lg:col-span-4">
            <div className="h-28 animate-pulse rounded-2xl bg-surface-container-high/70" />
            <div className="h-28 animate-pulse rounded-2xl bg-surface-container-high/70" />
            <div className="h-28 animate-pulse rounded-2xl bg-surface-container-high/70" />
          </div>
          <div className="h-96 animate-pulse rounded-2xl bg-surface-container-high/70 lg:col-span-8" />
        </div>
      ) : resources.length === 0 ? (
        <div className="civic-sheet flex flex-col items-start gap-3 rounded-2xl p-6">
          <p className="font-display text-lg font-semibold text-on-surface">
            No guides match your current filter
          </p>
          <p className="text-sm text-on-surface-variant">
            Try clearing your search term or viewing all emergency categories.
          </p>
          <button
            type="button"
            onClick={() => {
              setCategory("ALL");
              setQuery("");
            }}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-outline-variant bg-surface-container-lowest px-4 py-2 font-label text-xs font-bold text-on-surface transition-colors hover:bg-surface-container-low"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Clear filters</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          <section
            aria-label="Available guides"
            className="space-y-3 lg:col-span-4 print:hidden"
          >
            <div className="flex items-center justify-between px-1">
              <h2 className="font-label text-xs font-bold uppercase tracking-[0.14em] text-outline">
                Emergency Guides ({resources.length})
              </h2>
            </div>

            {resources.map((res) => {
              const isSelected = selected?.slug === res.slug;
              return (
                <button
                  key={res.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setSelectedSlug(res.slug)}
                  className={`w-full rounded-2xl border p-5 text-left transition-all ${
                    isSelected
                      ? "border-primary border-l-4 border-l-primary bg-surface-container-lowest shadow-xs"
                      : "border-outline-variant/75 bg-surface-container-lowest/80 hover:border-primary/50 hover:bg-surface-container-lowest"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span
                      className={`inline-flex items-center rounded-full px-2.5 py-0.5 font-label text-xs font-bold ${getCategoryBadge(
                        res.category
                      )}`}
                    >
                      {formatCategoryLabel(res.category)}
                    </span>
                  </div>
                  <h3 className="mt-3 font-display text-lg font-semibold text-on-surface">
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
              className="civic-sheet overflow-hidden rounded-2xl lg:col-span-8 print:col-span-12 print:border-0 print:shadow-none"
            >
              <div className="flex flex-col justify-between gap-4 bg-error px-6 py-4 text-on-error sm:flex-row sm:items-center sm:px-7">
                <div className="flex items-center gap-3.5">
                  <AlertCircle className="h-6 w-6 shrink-0" aria-hidden="true" />
                  <div>
                    <p className="font-label text-sm font-bold">
                      Call 911 or Cabuyao Emergency Hotline immediately
                    </p>
                    <p className="text-xs text-on-error/90">
                      Do not delay emergency dispatch while starting first-aid
                      steps.
                    </p>
                  </div>
                </div>
                <a
                  href="tel:911"
                  className="inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-surface-container-lowest px-4 py-2 font-label text-xs font-bold text-error shadow-xs transition-colors hover:bg-error-container"
                >
                  <PhoneCall className="h-4 w-4" aria-hidden="true" />
                  <span>Call 911</span>
                </a>
              </div>

              <div className="space-y-6 p-6 sm:p-8 print:p-0">
                <div className="border-b border-outline-variant/65 pb-5">
                  <div className="mb-2 flex flex-wrap items-center gap-2.5">
                    <span
                      className={`inline-flex items-center rounded-full px-2.5 py-0.5 font-label text-xs font-bold ${getCategoryBadge(
                        selected.category
                      )}`}
                    >
                      {formatCategoryLabel(selected.category)}
                    </span>
                    <span className="inline-flex items-center gap-1 font-label text-xs font-bold text-tertiary">
                      <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>DOH &amp; AHA Aligned</span>
                    </span>
                  </div>
                  <h2 className="font-display text-2xl font-semibold text-on-surface sm:text-3xl">
                    {selected.title}
                  </h2>
                  <p className="mt-1.5 text-sm leading-relaxed text-on-surface-variant">
                    {selected.summary}
                  </p>
                </div>

                <ol className="divide-y divide-outline-variant/60">
                  {selected.stepsJson.map((step) => (
                    <li
                      key={step.step}
                      className="flex items-start gap-4 py-5 first:pt-0 last:pb-0"
                    >
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-fixed font-mono text-sm font-semibold text-on-primary-fixed tabular-nums">
                        {String(step.step).padStart(2, "0")}
                      </div>
                      <div className="min-w-0 flex-1">
                        <h3 className="font-display text-lg font-semibold text-on-surface">
                          Step {step.step}: {step.title}
                        </h3>
                        <p className="mt-1.5 text-sm leading-relaxed text-on-surface-variant">
                          {step.detail}
                        </p>
                      </div>
                    </li>
                  ))}
                </ol>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-outline-variant/65 pt-5">
                  <span className="text-xs text-on-surface-variant">
                    Verified clinical reference &bull; Barangay San Isidro
                    Health Center
                  </span>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-outline-variant bg-surface-container-lowest px-4 py-2 font-label text-xs font-bold text-on-surface transition-colors hover:bg-surface-container-low print:hidden"
                  >
                    <Printer className="h-4 w-4" aria-hidden="true" />
                    <span>Print Guide</span>
                  </button>
                </div>
              </div>
            </section>
          ) : null}
        </div>
      )}
    </div>
  );
}
