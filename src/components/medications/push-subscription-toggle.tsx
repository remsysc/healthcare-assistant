"use client";

import { Bell } from "lucide-react";
import { useEffect, useState } from "react";

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function PushSubscriptionToggle() {
  const [supported, setSupported] = useState(false);
  const [vapidPublicKey, setVapidPublicKey] = useState<string | null>(null);
  const [subscribedCount, setSubscribedCount] = useState(0);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const hasPush =
      typeof window !== "undefined" &&
      "serviceWorker" in navigator &&
      "PushManager" in window;
    setSupported(hasPush);

    async function loadStatus() {
      try {
        const res = await fetch("/api/v1/push/subscribe");
        if (!res.ok) {
          return;
        }
        const data = (await res.json()) as {
          vapidPublicKey: string | null;
          subscribedCount: number;
        };
        setVapidPublicKey(data.vapidPublicKey);
        setSubscribedCount(data.subscribedCount);
      } catch {
        setStatusMessage(null);
      }
    }
    void loadStatus();
  }, []);

  async function handleEnablePush() {
    if (!supported || !vapidPublicKey) {
      setStatusMessage("Browser push or VAPID keys are unavailable.");
      return;
    }

    setBusy(true);
    setStatusMessage(null);
    try {
      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
      });
      const json = subscription.toJSON();
      const response = await fetch("/api/v1/push/subscribe", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          endpoint: json.endpoint,
          keys: json.keys,
        }),
      });
      if (!response.ok) {
        setStatusMessage("Unable to save push subscription.");
        return;
      }
      setSubscribedCount((c) => c + 1);
      setStatusMessage("Web push reminders enabled.");
    } catch {
      setStatusMessage("Push permission denied or unsupported.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        disabled={busy || !supported || !vapidPublicKey}
        onClick={() => void handleEnablePush()}
        title={
          !vapidPublicKey
            ? "Configure VAPID keys to enable browser push"
            : "Enable browser push notifications"
        }
        className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-outline-variant/80 bg-surface-container-lowest px-3.5 py-2 font-label text-xs font-semibold text-on-surface transition-colors hover:bg-surface-container-low disabled:opacity-60"
      >
        <Bell className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
        <span>
          {subscribedCount > 0 ? `Push active (${subscribedCount})` : "Enable push"}
        </span>
      </button>
      {statusMessage ? (
        <span className="text-xs text-on-surface-variant">{statusMessage}</span>
      ) : null}
    </div>
  );
}
