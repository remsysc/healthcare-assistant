"use client";

import { LogOut } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { apiPost } from "@/lib/api-client";
import { clearAllOfflineSnapshots } from "@/lib/offline-cache";

export function LogoutButton() {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function handleLogout() {
    setPending(true);
    try {
      await clearAllOfflineSnapshots();
      await apiPost("/api/v1/auth/logout");
      router.push("/login");
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  return (
    <button
      type="button"
      onClick={handleLogout}
      disabled={pending}
      className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-outline-variant/80 bg-surface-container-lowest px-3.5 py-2 font-label text-xs font-semibold text-on-surface-variant transition-colors hover:border-primary/40 hover:bg-surface-container-low hover:text-primary disabled:cursor-not-allowed disabled:opacity-60"
    >
      <LogOut className="h-4 w-4" aria-hidden="true" />
      <span>{pending ? "Signing out..." : "Sign out"}</span>
    </button>
  );
}
