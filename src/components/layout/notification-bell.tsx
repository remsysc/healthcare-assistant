"use client";

import { Bell, Check } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { apiGet, apiPatch } from "@/lib/api-client";

interface NotificationRow {
  id: string;
  title: string;
  body: string;
  status: string;
  readAt: string | null;
  createdAt: string;
}

export function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationRow[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);

  const loadNotifications = useCallback(async () => {
    try {
      const data = await apiGet<{
        notifications?: NotificationRow[];
        unreadCount?: number;
      }>("/api/v1/notifications");
      setNotifications(data.notifications ?? []);
      setUnreadCount(data.unreadCount ?? 0);
    } catch {
      setUnreadCount(0);
    }
  }, []);

  useEffect(() => {
    void loadNotifications();
  }, [loadNotifications]);

  useEffect(() => {
    if (!open) {
      return;
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    }

    function handleClickOutside(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [open]);

  async function markRead(id: string) {
    try {
      await apiPatch(`/api/v1/notifications/${id}/read`);
      await loadNotifications();
    } catch {
      return;
    }
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={`Notifications${unreadCount > 0 ? ` (${unreadCount} unread)` : ""}`}
        aria-expanded={open}
        className="relative inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-outline-variant/80 bg-surface-container-lowest px-3.5 py-2 font-label text-xs font-bold text-on-surface transition-colors hover:border-primary/40 hover:text-primary"
      >
        <Bell className="h-4 w-4 text-primary" aria-hidden="true" />
        <span>Inbox</span>
        {unreadCount > 0 ? (
          <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-error px-1.5 font-mono text-xs font-bold text-on-error tabular-nums">
            {unreadCount}
          </span>
        ) : null}
      </button>

      {open ? (
        <div
          role="region"
          aria-label="Notification inbox"
          className="civic-sheet absolute right-0 z-30 mt-2 w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl lg:left-0 lg:right-auto"
        >
          <div className="flex items-center justify-between border-b border-outline-variant/70 bg-surface-container-low/60 px-4 py-3">
            <p className="font-display text-base font-semibold text-on-surface">
              Notifications
            </p>
            <button
              type="button"
              onClick={() => void loadNotifications()}
              className="inline-flex min-h-9 items-center px-2 font-label text-xs font-bold text-primary hover:underline"
            >
              Refresh
            </button>
          </div>
          <div className="max-h-64 divide-y divide-outline-variant/55 overflow-y-auto px-4 py-1">
            {notifications.length === 0 ? (
              <p className="py-4 text-xs text-on-surface-variant">
                No notifications yet.
              </p>
            ) : (
              notifications.map((item) => (
                <div
                  key={item.id}
                  className={`py-3 text-xs ${
                    item.readAt
                      ? "text-on-surface-variant"
                      : "text-on-surface"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-bold text-on-surface">{item.title}</p>
                    {!item.readAt ? (
                      <span
                        className="mt-1 h-2 w-2 shrink-0 rounded-full bg-primary"
                        aria-hidden="true"
                      />
                    ) : null}
                  </div>
                  <p className="mt-0.5 text-on-surface-variant">{item.body}</p>
                  {!item.readAt ? (
                    <button
                      type="button"
                      onClick={() => void markRead(item.id)}
                      className="mt-2 inline-flex min-h-9 items-center gap-1 font-label text-xs font-bold text-primary hover:underline"
                    >
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Mark read</span>
                    </button>
                  ) : null}
                </div>
              ))
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
