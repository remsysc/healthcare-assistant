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
      className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-4"
    >
      <div className="flex items-center gap-2">
        <BookPlus className="h-5 w-5 text-teal-700" aria-hidden="true" />
        <h2 className="text-base font-bold text-slate-900">
          Educational resource authoring
        </h2>
      </div>

      <form onSubmit={handleCreate} className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-4">
        <div className="grid gap-2 sm:grid-cols-3">
          <input
            type="text"
            required
            placeholder="Guide title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
          />
          <select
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
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
          >
            <option value="FIRST_AID">First Aid</option>
            <option value="CPR">CPR</option>
            <option value="EMERGENCY_RESPONSE">Emergency Response</option>
            <option value="GENERAL">General</option>
          </select>
          <label className="flex items-center gap-2 text-xs font-semibold text-slate-800">
            <input
              type="checkbox"
              checked={isPublished}
              onChange={(e) => setIsPublished(e.target.checked)}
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
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
        />

        <div className="space-y-2">
          {steps.map((step, idx) => (
            <div key={idx} className="grid gap-2 sm:grid-cols-2">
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
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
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
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
              />
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setSteps((prev) => [...prev, { title: "", detail: "" }])}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Add step</span>
          </button>
          <button
            type="submit"
            disabled={busy}
            className="rounded-lg bg-teal-700 px-4 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
          >
            {busy ? "Saving..." : "Save guide"}
          </button>
        </div>
      </form>

      {error ? (
        <p className="text-xs font-medium text-red-700">{error}</p>
      ) : null}
      {feedback ? (
        <p className="text-xs font-medium text-teal-800">{feedback}</p>
      ) : null}

      <div className="space-y-2">
        {resources.map((res) => (
          <div
            key={res.id}
            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs"
          >
            <div>
              <p className="font-semibold text-slate-900">
                {res.title}{" "}
                <span className="font-mono text-[11px] text-slate-500">
                  ({res.slug})
                </span>
              </p>
              <p className="text-slate-600">{res.category.replace("_", " ")}</p>
            </div>
            <div className="flex items-center gap-2">
              <span
                className={`rounded px-2 py-0.5 text-[11px] font-bold ${
                  res.isPublished
                    ? "bg-teal-100 text-teal-900"
                    : "bg-slate-200 text-slate-800"
                }`}
              >
                {res.isPublished ? "Published" : "Draft"}
              </span>
              <button
                type="button"
                onClick={() => void togglePublish(res)}
                className="rounded border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-800 hover:bg-slate-100"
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
