import { ArrowLeft } from "lucide-react";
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
      <div className="mx-auto w-full max-w-screen-2xl px-4 py-6 sm:px-6 lg:px-10 lg:py-8">
        <RoleShell user={session.user}>
          <div className="space-y-6">
            <ResourcesCatalog />
            {canAuthor ? <ResourceEditorPanel /> : null}
          </div>
        </RoleShell>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-screen-2xl space-y-6 px-4 py-6 sm:px-6 lg:px-10 lg:py-8">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-outline-variant/50 pb-4 print:hidden">
        <Link
          href="/"
          className="inline-flex min-h-11 items-center gap-2 rounded-xl px-2 font-label text-sm font-semibold text-on-surface-variant transition-colors hover:text-primary"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to Barangay San Isidro Health Center</span>
        </Link>
      </div>
      <ResourcesCatalog />
    </div>
  );
}
