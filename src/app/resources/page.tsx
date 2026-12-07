import { ArrowLeft, LogIn } from "lucide-react";
import Link from "next/link";
import { RoleShell } from "@/components/layout/role-shell";
import { ResourceEditorPanel } from "@/components/resources/resource-editor-panel";
import { ResourcesCatalog } from "@/components/resources/resources-catalog";
import { getOptionalSession } from "@/modules/auth/session";

export const dynamic = "force-dynamic";

export default async function ResourcesPage() {
  const session = await getOptionalSession();

  if (session) {
    const canAuthor =
      session.user.role === "ADMIN" || session.user.role === "PROFESSIONAL";

    return (
      <RoleShell user={session.user}>
        <div className="space-y-6">
          <ResourcesCatalog />
          {canAuthor ? <ResourceEditorPanel /> : null}
        </div>
      </RoleShell>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-outline-variant/50 pb-4">
        <Link
          href="/"
          className="inline-flex min-h-11 items-center gap-2 rounded-xl px-2 font-label text-sm font-semibold text-on-surface-variant transition-colors hover:text-primary"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to Barangay San Isidro Health Center</span>
        </Link>
        <Link
          href="/login"
          className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-outline-variant/80 bg-surface-container-lowest px-4 py-2 font-label text-xs font-semibold text-on-surface transition-colors hover:bg-surface-container-low"
        >
          <LogIn className="h-4 w-4 text-primary" aria-hidden="true" />
          <span>Resident Sign In</span>
        </Link>
      </div>
      <ResourcesCatalog />
    </div>
  );
}
