"use client";

import { WifiOff } from "lucide-react";
import { useEffect } from "react";
import { useOnlineStatus } from "@/lib/use-online-status";

export function PwaRuntime() {
  const online = useOnlineStatus();

  useEffect(() => {
    if (typeof window !== "undefined" && "serviceWorker" in navigator) {
      void navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    }
  }, []);

  if (online) {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="assertive"
      data-testid="offline-banner"
      className="border-b border-secondary-fixed-dim bg-on-secondary-fixed px-4 py-2.5 text-xs font-semibold text-secondary-fixed"
    >
      <div className="mx-auto flex max-w-7xl items-center gap-2.5 sm:px-2">
        <WifiOff className="h-4 w-4 shrink-0 text-secondary-fixed-dim" aria-hidden="true" />
        <span>
          OFFLINE &mdash; Read-Only Mode. Cached emergency guides and your active
          prescriptions remain viewable; changes are disabled until reconnected.
        </span>
      </div>
    </div>
  );
}
