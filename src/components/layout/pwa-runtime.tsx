"use client";

import { WifiOff } from "lucide-react";
import { useEffect } from "react";
import { useOnlineStatus } from "@/lib/use-online-status";

export function PwaRuntime() {
  const online = useOnlineStatus();

  useEffect(() => {
    if (
      typeof window !== "undefined" &&
      "serviceWorker" in navigator
    ) {
      void navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    }
  }, []);

  if (online) {
    return null;
  }

  return (
    <div
      role="status"
      data-testid="offline-banner"
      className="border-b border-amber-400 bg-amber-950 px-4 py-2 text-xs font-bold text-amber-50"
    >
      <div className="mx-auto flex max-w-6xl items-center gap-2">
        <WifiOff className="h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />
        <span>
          OFFLINE — Read-Only Mode. Cached emergency guides and your active
          prescriptions remain viewable; changes are disabled until reconnected.
        </span>
      </div>
    </div>
  );
}
