"use client";

import { Bell, Check } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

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

  async function markRead(id: string) {
    const response = await fetch(`/api/v1/notifications/${id}/read`, {
      method: "PATCH",
    });
    if (response.ok) {
      await loadNotifications();
    }
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label="Notifications"
        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 transition hover:bg-slate-100"
      >
        <Bell className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
        <span>Inbox</span>
        {unreadCount > 0 ? (
          <span className="rounded-full bg-teal-700 px-1.5 py-0.5 text-[10px] font-bold text-white">
            {unreadCount}
          </span>
        ) : null}
      </button>

      {open ? (
        <div className="absolute right-0 z-20 mt-2 w-80 rounded-xl border border-slate-200 bg-white p-3 shadow-lg">
          <div className="flex items-center justify-between border-b border-slate-200 pb-2">
            <p className="text-xs font-bold text-slate-900">Notifications</p>
            <button
              type="button"
              onClick={() => void loadNotifications()}
              className="text-[11px] font-semibold text-teal-800 hover:underline"
            >
              Refresh
            </button>
          </div>
          <div className="mt-2 max-h-64 space-y-2 overflow-y-auto">
            {notifications.length === 0 ? (
              <p className="text-xs text-slate-600">No notifications yet.</p>
            ) : (
              notifications.map((item) => (
                <div
                  key={item.id}
                  className={`rounded-lg border p-2.5 text-xs ${
                    item.readAt
                      ? "border-slate-200 bg-slate-50 text-slate-700"
                      : "border-teal-200 bg-teal-50/50 text-slate-900"
                  }`}
                >
                  <p className="font-semibold">{item.title}</p>
                  <p className="mt-0.5 text-slate-600">{item.body}</p>
                  {!item.readAt ? (
                    <button
                      type="button"
                      onClick={() => void markRead(item.id)}
                      className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-semibold text-teal-800 hover:underline"
                    >
                      <Check className="h-3 w-3" aria-hidden="true" />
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
