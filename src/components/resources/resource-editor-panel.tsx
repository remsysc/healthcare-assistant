"use client";

import { BookPlus, Plus } from "lucide-react";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import type { ResourceRecord } from "@/components/resources/resources-catalog";

interface DraftStep {
  title: string;
  detail: string;
}

export function ResourceEditorPanel() {
  const [resources, setResources] = useState<ResourceRecord[]>([]);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<
    "FIRST_AID" | "CPR" | "EMERGENCY_RESPONSE" | "GENERAL"
  >("FIRST_AID");
  const [summary, setSummary] = useState("");
  const [isPublished, setIsPublished] = useState(true);
  const [steps, setSteps] = useState<DraftStep[]>([{ title: "", detail: "" }]);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const loadAll = useCallback(async () => {
    try {
      const response = await fetch("/api/v1/resources?includeDrafts=true");
      const data = (await response.json()) as { resources?: ResourceRecord[] };
      if (response.ok) {
        setResources(data.resources ?? []);
      }
    } catch {
      setError("Network error while loading guides.");
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setFeedback(null);
    setBusy(true);

    try {
      const response = await fetch("/api/v1/resources", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          title,
          category,
          summary,
          isPublished,
          stepsJson: steps.map((s, idx) => ({
            step: idx + 1,
            title: s.title,
            detail: s.detail,
          })),
        }),
      });

      const data = (await response.json()) as {
        resource?: ResourceRecord;
        error?: { message?: string };
      };
      if (!response.ok || !data.resource) {
        setError(data.error?.message ?? "Unable to create guide.");
        return;
      }

      setTitle("");
      setSummary("");
      setSteps([{ title: "", detail: "" }]);
      setFeedback(`Saved guide "${data.resource.title}".`);
      await loadAll();
    } catch {
      setError("Network error while creating guide.");
    } finally {
      setBusy(false);
    }
  }

  async function togglePublish(resource: ResourceRecord) {
    setError(null);
    setFeedback(null);
    const response = await fetch(`/api/v1/resources/${resource.id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ isPublished: !resource.isPublished }),
    });
    if (response.ok) {
      setFeedback(
        `${resource.title} ${resource.isPublished ? "archived to draft" : "published"}.`
      );
      await loadAll();
    }
  }

  return (
    <section
      id="resource-editor"
      className="rounded-2xl border border-outline-variant/60 bg-surface-container-lowest p-6 shadow-xs space-y-5"
    >
      <div className="flex items-center gap-3 border-b border-outline-variant/50 pb-4">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-fixed/60 text-primary">
          <BookPlus className="h-5 w-5" aria-hidden="true" />
        </div>
        <div>
          <h2 className="font-display text-lg font-bold text-on-surface">
            Educational resource authoring
          </h2>
          <p className="text-xs text-on-surface-variant">
            Publish or archive verified emergency guides for BHWs and residents
          </p>
        </div>
      </div>

      <form
        onSubmit={handleCreate}
        className="space-y-3 rounded-2xl border border-outline-variant/50 bg-surface-container-low/50 p-5"
      >
        <div className="grid gap-3 sm:grid-cols-3">
          <input
            type="text"
            required
            placeholder="Guide title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="rounded-xl border border-outline-variant/80 bg-surface-container-lowest px-3.5 py-2.5 text-xs text-on-surface"
          />
          <select
            aria-label="Guide category"
            value={category}
            onChange={(e) =>
              setCategory(
                e.target.value as
                  | "FIRST_AID"
                  | "CPR"
                  | "EMERGENCY_RESPONSE"
                  | "GENERAL"
              )
            }
            className="rounded-xl border border-outline-variant/80 bg-surface-container-lowest px-3.5 py-2.5 text-xs text-on-surface"
          >
            <option value="FIRST_AID">First Aid</option>
            <option value="CPR">CPR</option>
            <option value="EMERGENCY_RESPONSE">Emergency Response</option>
            <option value="GENERAL">General</option>
          </select>
          <label className="flex cursor-pointer items-center gap-2 font-label text-xs font-semibold text-on-surface">
            <input
              type="checkbox"
              checked={isPublished}
              onChange={(e) => setIsPublished(e.target.checked)}
              className="h-4 w-4 accent-primary-container"
            />
            <span>Publish immediately</span>
          </label>
        </div>

        <input
          type="text"
          required
          placeholder="Short summary"
          value={summary}
          onChange={(e) => setSummary(e.target.value)}
          className="w-full rounded-xl border border-outline-variant/80 bg-surface-container-lowest px-3.5 py-2.5 text-xs text-on-surface"
        />

        <div className="space-y-2.5">
          {steps.map((step, idx) => (
            <div key={idx} className="grid gap-2.5 sm:grid-cols-2">
              <input
                type="text"
                required
                placeholder={`Step ${idx + 1} title`}
                value={step.title}
                onChange={(e) =>
                  setSteps((prev) =>
                    prev.map((row, i) =>
                      i === idx ? { ...row, title: e.target.value } : row
                    )
                  )
                }
                className="rounded-xl border border-outline-variant/80 bg-surface-container-lowest px-3.5 py-2.5 text-xs text-on-surface"
              />
              <input
                type="text"
                required
                placeholder={`Step ${idx + 1} instruction`}
                value={step.detail}
                onChange={(e) =>
                  setSteps((prev) =>
                    prev.map((row, i) =>
                      i === idx ? { ...row, detail: e.target.value } : row
                    )
                  )
                }
                className="rounded-xl border border-outline-variant/80 bg-surface-container-lowest px-3.5 py-2.5 text-xs text-on-surface"
              />
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <button
            type="button"
            onClick={() => setSteps((prev) => [...prev, { title: "", detail: "" }])}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-outline-variant/80 bg-surface-container-lowest px-3.5 py-2 font-label text-xs font-semibold text-on-surface hover:bg-surface-container-low"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Add step</span>
          </button>
          <button
            type="submit"
            disabled={busy}
            className="min-h-10 rounded-xl bg-primary-container px-5 py-2 font-label text-xs font-semibold text-on-primary shadow-xs hover:bg-primary disabled:opacity-60"
          >
            {busy ? "Saving..." : "Save guide"}
          </button>
        </div>
      </form>

      {error ? (
        <p role="alert" className="text-xs font-semibold text-error">
          {error}
        </p>
      ) : null}
      {feedback ? (
        <p role="status" aria-live="polite" className="text-xs font-semibold text-tertiary">
          {feedback}
        </p>
      ) : null}

      <div className="divide-y divide-outline-variant/50">
        {resources.map((res) => (
          <div
            key={res.id}
            className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs"
          >
            <div>
              <p className="font-semibold text-on-surface">
                {res.title}{" "}
                <span className="font-mono text-on-surface-variant">({res.slug})</span>
              </p>
              <p className="text-on-surface-variant">{res.category.replace("_", " ")}</p>
            </div>
            <div className="flex items-center gap-2">
              <span
                className={`rounded-full px-2.5 py-0.5 font-label text-xs font-semibold ${
                  res.isPublished
                    ? "bg-tertiary-fixed text-on-tertiary-fixed"
                    : "bg-surface-container-high text-on-surface-variant"
                }`}
              >
                {res.isPublished ? "Published" : "Draft"}
              </span>
              <button
                type="button"
                onClick={() => void togglePublish(res)}
                className="min-h-9 rounded-xl border border-outline-variant/80 bg-surface-container-lowest px-3 py-1.5 font-label text-xs font-semibold text-on-surface hover:bg-surface-container-low"
              >
                {res.isPublished ? "Unpublish" : "Publish"}
              </button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
