"use client";

import { Megaphone, Pill, Trash2 } from "lucide-react";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  ADVISORY_CATEGORY_STYLES,
  STOCK_STATUS_STYLES,
} from "@/components/clinic-board/styles";
import {
  ADVISORY_CATEGORIES,
  ADVISORY_CATEGORY_META,
  STOCK_CATEGORIES,
  STOCK_CATEGORY_META,
  STOCK_STATUSES,
  STOCK_STATUS_META,
  formatStockBadgeLabel,
  type AdvisoryCategory,
  type StockCategory,
  type StockStatus,
} from "@/core/clinic-board/registry";
import {
  apiDelete,
  apiGet,
  apiPatch,
  apiPost,
  getErrorMessage,
} from "@/lib/api-client";

interface StockItemRecord {
  id: string;
  category: StockCategory;
  name: string;
  description: string;
  status: StockStatus;
  statusNote: string | null;
  sortOrder: number;
  isPublished: boolean;
}

interface AdvisoryRecord {
  id: string;
  category: AdvisoryCategory;
  title: string;
  body: string;
  sortOrder: number;
  isPublished: boolean;
}

export function ClinicBoardManager() {
  const [stockItems, setStockItems] = useState<StockItemRecord[]>([]);
  const [advisories, setAdvisories] = useState<AdvisoryRecord[]>([]);

  const [stockCategory, setStockCategory] = useState<StockCategory>("MEDICINE");
  const [stockName, setStockName] = useState("");
  const [stockDescription, setStockDescription] = useState("");
  const [stockStatus, setStockStatus] = useState<StockStatus>("AVAILABLE");
  const [stockStatusNote, setStockStatusNote] = useState("");
  const [stockPublished, setStockPublished] = useState(true);
  const [stockBusy, setStockBusy] = useState(false);
  const [stockFeedback, setStockFeedback] = useState<string | null>(null);
  const [stockError, setStockError] = useState<string | null>(null);

  const [advisoryCategory, setAdvisoryCategory] =
    useState<AdvisoryCategory>("IMMUNIZATION");
  const [advisoryTitle, setAdvisoryTitle] = useState("");
  const [advisoryBody, setAdvisoryBody] = useState("");
  const [advisoryPublished, setAdvisoryPublished] = useState(true);
  const [advisoryBusy, setAdvisoryBusy] = useState(false);
  const [advisoryFeedback, setAdvisoryFeedback] = useState<string | null>(null);
  const [advisoryError, setAdvisoryError] = useState<string | null>(null);

  const [editingAdvisoryId, setEditingAdvisoryId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editBody, setEditBody] = useState("");
  const [editCategory, setEditCategory] =
    useState<AdvisoryCategory>("IMMUNIZATION");

  const loadAll = useCallback(async () => {
    try {
      const [stockData, advisoryData] = await Promise.all([
        apiGet<{ items?: StockItemRecord[] }>(
          "/api/v1/stock?includeUnpublished=true",
          "Unable to load stock items."
        ),
        apiGet<{ advisories?: AdvisoryRecord[] }>(
          "/api/v1/advisories?includeUnpublished=true",
          "Unable to load advisories."
        ),
      ]);

      setStockItems(stockData.items ?? []);
      setAdvisories(advisoryData.advisories ?? []);
    } catch (err) {
      setStockError(
        getErrorMessage(err, "Network error while loading clinic board data.")
      );
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  async function handleCreateStock(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStockError(null);
    setStockFeedback(null);
    setStockBusy(true);

    try {
      const data = await apiPost<{ item?: StockItemRecord }>(
        "/api/v1/stock",
        {
          category: stockCategory,
          name: stockName,
          description: stockDescription,
          status: stockStatus,
          statusNote: stockStatusNote.trim() || null,
          isPublished: stockPublished,
        },
        "Unable to save stock item."
      );
      if (!data.item) {
        setStockError("Unable to save stock item.");
        return;
      }

      setStockName("");
      setStockDescription("");
      setStockStatusNote("");
      setStockFeedback(`Saved stock item "${data.item.name}".`);
      await loadAll();
    } catch (err) {
      setStockError(
        getErrorMessage(err, "Network error while creating stock item.")
      );
    } finally {
      setStockBusy(false);
    }
  }

  async function handleUpdateStock(
    item: StockItemRecord,
    patch: { status?: StockStatus; isPublished?: boolean }
  ) {
    setStockError(null);
    setStockFeedback(null);
    try {
      await apiPatch(
        `/api/v1/stock/${item.id}`,
        patch,
        `Unable to update "${item.name}".`
      );
      setStockFeedback(`Updated "${item.name}".`);
      await loadAll();
    } catch (err) {
      setStockError(getErrorMessage(err, `Unable to update "${item.name}".`));
    }
  }

  async function handleDeleteStock(item: StockItemRecord) {
    setStockError(null);
    setStockFeedback(null);
    try {
      await apiDelete(
        `/api/v1/stock/${item.id}`,
        undefined,
        `Unable to remove "${item.name}".`
      );
      setStockFeedback(`Removed "${item.name}".`);
      await loadAll();
    } catch (err) {
      setStockError(getErrorMessage(err, `Unable to remove "${item.name}".`));
    }
  }

  async function handleCreateAdvisory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAdvisoryError(null);
    setAdvisoryFeedback(null);
    setAdvisoryBusy(true);

    try {
      const data = await apiPost<{ advisory?: AdvisoryRecord }>(
        "/api/v1/advisories",
        {
          category: advisoryCategory,
          title: advisoryTitle,
          body: advisoryBody,
          isPublished: advisoryPublished,
        },
        "Unable to save advisory."
      );
      if (!data.advisory) {
        setAdvisoryError("Unable to save advisory.");
        return;
      }

      setAdvisoryTitle("");
      setAdvisoryBody("");
      setAdvisoryFeedback(`Saved advisory "${data.advisory.title}".`);
      await loadAll();
    } catch (err) {
      setAdvisoryError(
        getErrorMessage(err, "Network error while creating advisory.")
      );
    } finally {
      setAdvisoryBusy(false);
    }
  }

  function startEditAdvisory(advisory: AdvisoryRecord) {
    setEditingAdvisoryId(advisory.id);
    setEditCategory(advisory.category);
    setEditTitle(advisory.title);
    setEditBody(advisory.body);
  }

  async function handleSaveAdvisoryEdit(id: string) {
    setAdvisoryError(null);
    setAdvisoryFeedback(null);
    try {
      await apiPatch(
        `/api/v1/advisories/${id}`,
        {
          category: editCategory,
          title: editTitle,
          body: editBody,
        },
        "Unable to update advisory."
      );
      setEditingAdvisoryId(null);
      setAdvisoryFeedback("Updated advisory.");
      await loadAll();
    } catch (err) {
      setAdvisoryError(getErrorMessage(err, "Unable to update advisory."));
    }
  }

  async function handleToggleAdvisoryPublish(advisory: AdvisoryRecord) {
    setAdvisoryError(null);
    setAdvisoryFeedback(null);
    try {
      await apiPatch(
        `/api/v1/advisories/${advisory.id}`,
        { isPublished: !advisory.isPublished },
        `Unable to update "${advisory.title}".`
      );
      setAdvisoryFeedback(
        `${advisory.title} ${advisory.isPublished ? "moved to draft" : "published"}.`
      );
      await loadAll();
    } catch (err) {
      setAdvisoryError(
        getErrorMessage(err, `Unable to update "${advisory.title}".`)
      );
    }
  }

  async function handleDeleteAdvisory(advisory: AdvisoryRecord) {
    setAdvisoryError(null);
    setAdvisoryFeedback(null);
    try {
      await apiDelete(
        `/api/v1/advisories/${advisory.id}`,
        undefined,
        `Unable to remove "${advisory.title}".`
      );
      setAdvisoryFeedback(`Removed "${advisory.title}".`);
      await loadAll();
    } catch (err) {
      setAdvisoryError(
        getErrorMessage(err, `Unable to remove "${advisory.title}".`)
      );
    }
  }

  return (
    <div id="clinic-board" className="space-y-6">
      <section
        id="stock-manager"
        className="space-y-5 rounded-2xl border border-outline-variant/60 bg-surface-container-lowest p-6 shadow-xs"
      >
        <div className="flex items-center gap-3 border-b border-outline-variant/50 pb-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-fixed/80 text-primary">
            <Pill className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="font-display text-lg font-bold text-on-surface">
              Medicine &amp; Vaccine Stock Availability
            </h2>
            <p className="text-xs text-on-surface-variant">
              Update live clinic medicine and immunization stock displayed on the public landing page
            </p>
          </div>
        </div>

        <form
          onSubmit={handleCreateStock}
          className="space-y-3 rounded-2xl border border-outline-variant/50 bg-surface-container-low/50 p-5"
        >
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1">
              <label htmlFor="stock-cat" className="block font-label text-xs font-semibold text-on-surface-variant">
                Category
              </label>
              <select
                id="stock-cat"
                aria-label="Stock category"
                value={stockCategory}
                onChange={(e) => setStockCategory(e.target.value as StockCategory)}
                className="min-h-11 w-full rounded-xl border border-outline-variant/80 bg-surface-container-lowest px-3.5 py-2.5 text-sm text-on-surface"
              >
                {STOCK_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {STOCK_CATEGORY_META[cat].label}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label htmlFor="stock-name" className="block font-label text-xs font-semibold text-on-surface-variant">
                Item name
              </label>
              <input
                id="stock-name"
                type="text"
                required
                placeholder="Medicine or vaccine name"
                value={stockName}
                onChange={(e) => setStockName(e.target.value)}
                className="min-h-11 w-full rounded-xl border border-outline-variant/80 bg-surface-container-lowest px-3.5 py-2.5 text-sm text-on-surface"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="stock-status" className="block font-label text-xs font-semibold text-on-surface-variant">
                Availability status
              </label>
              <select
                id="stock-status"
                aria-label="Stock status"
                value={stockStatus}
                onChange={(e) => setStockStatus(e.target.value as StockStatus)}
                className="min-h-11 w-full rounded-xl border border-outline-variant/80 bg-surface-container-lowest px-3.5 py-2.5 text-sm text-on-surface"
              >
                {STOCK_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {STOCK_STATUS_META[st].label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <label htmlFor="stock-desc" className="block font-label text-xs font-semibold text-on-surface-variant">
                Allocation details
              </label>
              <input
                id="stock-desc"
                type="text"
                required
                placeholder="Allocation detail (e.g. Hypertension • 30-day supply)"
                value={stockDescription}
                onChange={(e) => setStockDescription(e.target.value)}
                className="min-h-11 w-full rounded-xl border border-outline-variant/80 bg-surface-container-lowest px-3.5 py-2.5 text-sm text-on-surface"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="stock-note" className="block font-label text-xs font-semibold text-on-surface-variant">
                Status note (optional)
              </label>
              <input
                id="stock-note"
                type="text"
                placeholder="Optional status note (e.g. Restocking Thu)"
                value={stockStatusNote}
                onChange={(e) => setStockStatusNote(e.target.value)}
                className="min-h-11 w-full rounded-xl border border-outline-variant/80 bg-surface-container-lowest px-3.5 py-2.5 text-sm text-on-surface"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <label className="flex min-h-11 cursor-pointer items-center gap-2 font-label text-xs font-semibold text-on-surface">
              <input
                type="checkbox"
                checked={stockPublished}
                onChange={(e) => setStockPublished(e.target.checked)}
                className="h-4 w-4 accent-primary-container"
              />
              <span>Show on public portal</span>
            </label>
            <button
              type="submit"
              disabled={stockBusy}
              className="min-h-11 rounded-xl bg-primary-container px-5 py-2 font-label text-xs font-semibold text-on-primary shadow-xs hover:bg-primary disabled:opacity-60"
            >
              {stockBusy ? "Saving..." : "Add stock item"}
            </button>
          </div>
        </form>

        {stockError ? (
          <p role="alert" className="text-xs font-semibold text-error">
            {stockError}
          </p>
        ) : null}
        {stockFeedback ? (
          <p role="status" aria-live="polite" className="text-xs font-semibold text-tertiary">
            {stockFeedback}
          </p>
        ) : null}

        <div className="divide-y divide-outline-variant/50">
          {stockItems.map((item) => (
            <div
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs"
            >
              <div>
                <p className="font-semibold text-on-surface">
                  {item.name}{" "}
                  <span className="font-normal text-on-surface-variant">
                    ({item.category === "MEDICINE" ? "Medicine" : "Vaccine"})
                  </span>
                </p>
                <p className="text-on-surface-variant">{item.description}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-label text-xs font-semibold ${STOCK_STATUS_STYLES[item.status].badgeClass}`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${STOCK_STATUS_STYLES[item.status].dotClass}`}
                    aria-hidden="true"
                  />
                  <span>{formatStockBadgeLabel(item.status, item.statusNote)}</span>
                </span>
                <select
                  aria-label={`Status for ${item.name}`}
                  value={item.status}
                  onChange={(e) =>
                    void handleUpdateStock(item, {
                      status: e.target.value as StockStatus,
                    })
                  }
                  className="min-h-9 rounded-xl border border-outline-variant/80 bg-surface-container-lowest px-2.5 py-1 text-xs text-on-surface"
                >
                  {STOCK_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {STOCK_STATUS_META[st].label}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() =>
                    void handleUpdateStock(item, { isPublished: !item.isPublished })
                  }
                  className="min-h-9 rounded-xl border border-outline-variant/80 bg-surface-container-lowest px-3 py-1.5 font-label text-xs font-semibold text-on-surface hover:bg-surface-container-low"
                >
                  {item.isPublished ? "Hide" : "Publish"}
                </button>
                <button
                  type="button"
                  aria-label={`Delete ${item.name}`}
                  onClick={() => void handleDeleteStock(item)}
                  className="inline-flex min-h-9 items-center justify-center rounded-xl border border-outline-variant/80 bg-surface-container-lowest px-2.5 py-1.5 text-error hover:bg-error-container/30"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section
        id="advisory-manager"
        className="space-y-5 rounded-2xl border border-outline-variant/60 bg-surface-container-lowest p-6 shadow-xs"
      >
        <div className="flex items-center gap-3 border-b border-outline-variant/50 pb-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-secondary-fixed text-secondary">
            <Megaphone className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="font-display text-lg font-bold text-on-surface">
              Weekly Health Advisories
            </h2>
            <p className="text-xs text-on-surface-variant">
              Publish, edit, or hide weekly Barangay San Isidro Health Center announcements
            </p>
          </div>
        </div>

        <form
          onSubmit={handleCreateAdvisory}
          className="space-y-3 rounded-2xl border border-outline-variant/50 bg-surface-container-low/50 p-5"
        >
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1">
              <label htmlFor="advisory-cat" className="block font-label text-xs font-semibold text-on-surface-variant">
                Category
              </label>
              <select
                id="advisory-cat"
                aria-label="Advisory category"
                value={advisoryCategory}
                onChange={(e) =>
                  setAdvisoryCategory(e.target.value as AdvisoryCategory)
                }
                className="min-h-11 w-full rounded-xl border border-outline-variant/80 bg-surface-container-lowest px-3.5 py-2.5 text-sm text-on-surface"
              >
                {ADVISORY_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {ADVISORY_CATEGORY_META[cat].label}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1 sm:col-span-2">
              <label htmlFor="advisory-title" className="block font-label text-xs font-semibold text-on-surface-variant">
                Headline
              </label>
              <input
                id="advisory-title"
                type="text"
                required
                placeholder="Advisory headline"
                value={advisoryTitle}
                onChange={(e) => setAdvisoryTitle(e.target.value)}
                className="min-h-11 w-full rounded-xl border border-outline-variant/80 bg-surface-container-lowest px-3.5 py-2.5 text-sm text-on-surface"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label htmlFor="advisory-body" className="block font-label text-xs font-semibold text-on-surface-variant">
              Announcement details
            </label>
            <textarea
              id="advisory-body"
              required
              rows={2}
              placeholder="Schedule, location, and instructions for residents"
              value={advisoryBody}
              onChange={(e) => setAdvisoryBody(e.target.value)}
              className="w-full rounded-xl border border-outline-variant/80 bg-surface-container-lowest px-3.5 py-2.5 text-sm text-on-surface"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <label className="flex min-h-11 cursor-pointer items-center gap-2 font-label text-xs font-semibold text-on-surface">
              <input
                type="checkbox"
                checked={advisoryPublished}
                onChange={(e) => setAdvisoryPublished(e.target.checked)}
                className="h-4 w-4 accent-primary-container"
              />
              <span>Publish immediately</span>
            </label>
            <button
              type="submit"
              disabled={advisoryBusy}
              className="min-h-11 rounded-xl bg-primary-container px-5 py-2 font-label text-xs font-semibold text-on-primary shadow-xs hover:bg-primary disabled:opacity-60"
            >
              {advisoryBusy ? "Saving..." : "Post advisory"}
            </button>
          </div>
        </form>

        {advisoryError ? (
          <p role="alert" className="text-xs font-semibold text-error">
            {advisoryError}
          </p>
        ) : null}
        {advisoryFeedback ? (
          <p role="status" aria-live="polite" className="text-xs font-semibold text-tertiary">
            {advisoryFeedback}
          </p>
        ) : null}

        <div className="divide-y divide-outline-variant/50">
          {advisories.map((advisory) => (
            <div key={advisory.id} className="space-y-2 py-3 text-xs">
              {editingAdvisoryId === advisory.id ? (
                <div className="space-y-2.5 rounded-xl border border-outline-variant/60 bg-surface-container-low/60 p-3.5">
                  <div className="grid gap-2.5 sm:grid-cols-3">
                    <select
                      aria-label="Edit advisory category"
                      value={editCategory}
                      onChange={(e) =>
                        setEditCategory(e.target.value as AdvisoryCategory)
                      }
                      className="rounded-xl border border-outline-variant/80 bg-surface-container-lowest px-3 py-2 text-xs text-on-surface"
                    >
                      {ADVISORY_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {ADVISORY_CATEGORY_META[cat].label}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      className="rounded-xl border border-outline-variant/80 bg-surface-container-lowest px-3 py-2 text-xs text-on-surface sm:col-span-2"
                    />
                  </div>
                  <textarea
                    rows={2}
                    value={editBody}
                    onChange={(e) => setEditBody(e.target.value)}
                    className="w-full rounded-xl border border-outline-variant/80 bg-surface-container-lowest px-3 py-2 text-xs text-on-surface"
                  />
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleSaveAdvisoryEdit(advisory.id)}
                      className="min-h-9 rounded-xl bg-primary-container px-3.5 py-1.5 font-label text-xs font-semibold text-on-primary hover:bg-primary"
                    >
                      Save changes
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingAdvisoryId(null)}
                      className="min-h-9 rounded-xl border border-outline-variant/80 bg-surface-container-lowest px-3 py-1.5 font-label text-xs font-semibold text-on-surface"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 font-label text-xs font-semibold ${ADVISORY_CATEGORY_STYLES[advisory.category].badgeClass}`}
                      >
                        {ADVISORY_CATEGORY_META[advisory.category].label}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 font-label text-xs font-semibold ${
                          advisory.isPublished
                            ? "bg-tertiary-fixed text-on-tertiary-fixed"
                            : "bg-surface-container-high text-on-surface-variant"
                        }`}
                      >
                        {advisory.isPublished ? "Published" : "Draft"}
                      </span>
                    </div>
                    <p className="font-semibold text-on-surface">{advisory.title}</p>
                    <p className="text-on-surface-variant">{advisory.body}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => startEditAdvisory(advisory)}
                      className="min-h-9 rounded-xl border border-outline-variant/80 bg-surface-container-lowest px-3 py-1.5 font-label text-xs font-semibold text-on-surface hover:bg-surface-container-low"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleToggleAdvisoryPublish(advisory)}
                      className="min-h-9 rounded-xl border border-outline-variant/80 bg-surface-container-lowest px-3 py-1.5 font-label text-xs font-semibold text-on-surface hover:bg-surface-container-low"
                    >
                      {advisory.isPublished ? "Unpublish" : "Publish"}
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete ${advisory.title}`}
                      onClick={() => void handleDeleteAdvisory(advisory)}
                      className="inline-flex min-h-9 items-center justify-center rounded-xl border border-outline-variant/80 bg-surface-container-lowest px-2.5 py-1.5 text-error hover:bg-error-container/30"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
