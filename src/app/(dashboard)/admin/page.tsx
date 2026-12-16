import { Activity, ShieldCheck, Users } from "lucide-react";
import { redirect } from "next/navigation";
import { AdminConsole } from "@/components/admin/admin-console";
import { ClinicBoardManager } from "@/components/clinic-board/clinic-board-manager";
import { ResourceEditorPanel } from "@/components/resources/resource-editor-panel";
import { getRoleHomePath } from "@/core/auth/routes";
import { getAdminDashboardMetrics } from "@/modules/admin/service";
import { requireSession } from "@/modules/auth/session";

export const dynamic = "force-dynamic";

export default async function AdminWorkspacePage() {
  const session = await requireSession();
  if (session.user.role !== "ADMIN") {
    redirect(getRoleHomePath(session.user.role));
  }

  const { activeUsers, activeSessions, totalAudits } =
    await getAdminDashboardMetrics(session.user);

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 border-b border-outline-variant/70 pb-6 sm:flex-row sm:items-end">
        <div className="space-y-1.5">
          <span className="font-label text-xs font-semibold uppercase tracking-[0.14em] text-primary">
            City Health Operations
          </span>
          <h1 className="text-balance font-display text-3xl font-bold tracking-tight text-on-surface">
            System Operations &amp; Access Control
          </h1>
          <p className="text-sm leading-relaxed text-on-surface-variant">
            Barangay San Isidro Health Center &bull; Manage user accounts,
            roles, and activity logs.
          </p>
        </div>
        <div className="inline-flex items-center gap-2 self-start rounded-full border border-tertiary/25 bg-tertiary-fixed px-4 py-2 font-label text-xs font-semibold text-on-tertiary-fixed">
          <span
            className="h-2 w-2 rounded-full bg-tertiary"
            aria-hidden="true"
          />
          <span>System Healthy</span>
        </div>
      </div>

      <section
        aria-label="Administrator summary metrics"
        className="civic-sheet grid divide-y divide-outline-variant/65 overflow-hidden rounded-2xl sm:grid-cols-3 sm:divide-x sm:divide-y-0"
      >
        <div className="flex items-start justify-between gap-4 p-6 sm:p-7">
          <div className="space-y-2">
            <span className="font-label text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
              Active Accounts
            </span>
            <p className="font-display text-3xl font-bold tracking-tight text-on-surface tabular-nums">
              {activeUsers}
            </p>
          </div>
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-fixed text-primary">
            <Users className="h-5 w-5" aria-hidden="true" />
          </div>
        </div>
        <div className="flex items-start justify-between gap-4 p-6 sm:p-7">
          <div className="space-y-2">
            <span className="font-label text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
              Active Sessions
            </span>
            <p className="font-display text-3xl font-bold tracking-tight text-on-surface tabular-nums">
              {activeSessions}
            </p>
          </div>
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-tertiary-fixed text-tertiary">
            <Activity className="h-5 w-5" aria-hidden="true" />
          </div>
        </div>
        <div className="flex items-start justify-between gap-4 p-6 sm:p-7">
          <div className="space-y-2">
            <span className="font-label text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
              Activity Log Events
            </span>
            <p className="font-display text-3xl font-bold tracking-tight text-on-surface tabular-nums">
              {totalAudits}
            </p>
          </div>
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-secondary-fixed text-secondary">
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
          </div>
        </div>
      </section>

      <AdminConsole currentUserId={session.user.userId} />
      <ClinicBoardManager />
      <ResourceEditorPanel />
    </div>
  );
}
