"use client";

import { Bell, Check } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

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
      const response = await fetch("/api/v1/notifications");
      if (!response.ok) {
        return;
      }
      const data = (await response.json()) as {
        notifications?: NotificationRow[];
        unreadCount?: number;
      };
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
    const response = await fetch(`/api/v1/notifications/${id}/read`, {
      method: "PATCH",
    });
    if (response.ok) {
      await loadNotifications();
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
        className="relative inline-flex min-h-11 items-center gap-2 rounded-xl border border-outline-variant/80 bg-surface-container-lowest px-3.5 py-2 font-label text-xs font-semibold text-on-surface transition-colors hover:bg-surface-container-low"
      >
        <Bell className="h-4 w-4 text-primary" aria-hidden="true" />
        <span>Inbox</span>
        {unreadCount > 0 ? (
          <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-error px-1.5 font-label text-xs font-bold text-on-error tabular-nums">
            {unreadCount}
          </span>
        ) : null}
      </button>

      {open ? (
        <div
          role="region"
          aria-label="Notification inbox"
          className="absolute right-0 z-30 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-2xl border border-outline-variant/80 bg-surface-container-lowest p-4 shadow-lg lg:left-0 lg:right-auto"
        >
          <div className="flex items-center justify-between border-b border-outline-variant/50 pb-2.5">
            <p className="font-display text-sm font-bold text-on-surface">
              Notifications
            </p>
            <button
              type="button"
              onClick={() => void loadNotifications()}
              className="inline-flex min-h-9 items-center px-2 font-label text-xs font-semibold text-primary hover:underline"
            >
              Refresh
            </button>
          </div>
          <div className="mt-3 max-h-64 space-y-2 overflow-y-auto">
            {notifications.length === 0 ? (
              <p className="py-2 text-xs text-on-surface-variant">
                No notifications yet.
              </p>
            ) : (
              notifications.map((item) => (
                <div
                  key={item.id}
                  className={`rounded-xl border p-3 text-xs ${
                    item.readAt
                      ? "border-outline-variant/50 bg-surface-container-low/60 text-on-surface-variant"
                      : "border-primary-container/30 bg-primary-fixed/25 text-on-surface"
                  }`}
                >
                  <p className="font-semibold text-on-surface">{item.title}</p>
                  <p className="mt-0.5 text-on-surface-variant">{item.body}</p>
                  {!item.readAt ? (
                    <button
                      type="button"
                      onClick={() => void markRead(item.id)}
                      className="mt-2 inline-flex min-h-9 items-center gap-1 font-label text-xs font-semibold text-primary hover:underline"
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
