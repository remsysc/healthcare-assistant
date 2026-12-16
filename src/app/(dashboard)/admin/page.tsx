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
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-outline-variant/75 pb-5 sm:flex-row sm:items-end">
        <div>
          <span className="font-label text-xs font-bold uppercase tracking-[0.16em] text-primary">
            City Health Operations
          </span>
          <h1 className="mt-1.5 text-balance font-display text-3xl font-semibold text-on-surface">
            System Operations &amp; Access Control
          </h1>
          <p className="mt-1 text-sm text-on-surface-variant">
            Barangay San Isidro Health Center &bull; Manage user accounts,
            roles, and activity logs.
          </p>
        </div>
        <div className="inline-flex items-center gap-2 self-start rounded-full border border-tertiary/25 bg-tertiary-fixed px-4 py-2 font-label text-xs font-bold text-on-tertiary-fixed">
          <span
            className="h-2 w-2 rounded-full bg-tertiary"
            aria-hidden="true"
          />
          <span>System Healthy</span>
        </div>
      </div>

      <section
        aria-label="Administrator summary metrics"
        className="civic-sheet grid divide-y divide-outline-variant/70 overflow-hidden rounded-2xl sm:grid-cols-3 sm:divide-x sm:divide-y-0"
      >
        <div className="border-t-2 border-t-primary p-5">
          <div className="flex items-center justify-between">
            <span className="font-label text-xs font-bold uppercase tracking-wider text-on-surface-variant">
              Active Accounts
            </span>
            <Users className="h-4 w-4 text-primary" aria-hidden="true" />
          </div>
          <p className="mt-2 font-mono text-3xl font-semibold text-on-surface tabular-nums">
            {activeUsers}
          </p>
        </div>
        <div className="border-t-2 border-t-tertiary p-5">
          <div className="flex items-center justify-between">
            <span className="font-label text-xs font-bold uppercase tracking-wider text-on-surface-variant">
              Active Sessions
            </span>
            <Activity className="h-4 w-4 text-tertiary" aria-hidden="true" />
          </div>
          <p className="mt-2 font-mono text-3xl font-semibold text-on-surface tabular-nums">
            {activeSessions}
          </p>
        </div>
        <div className="border-t-2 border-t-secondary p-5">
          <div className="flex items-center justify-between">
            <span className="font-label text-xs font-bold uppercase tracking-wider text-on-surface-variant">
              Activity Log Events
            </span>
            <ShieldCheck
              className="h-4 w-4 text-secondary"
              aria-hidden="true"
            />
          </div>
          <p className="mt-2 font-mono text-3xl font-semibold text-on-surface tabular-nums">
            {totalAudits}
          </p>
        </div>
      </section>

      <AdminConsole currentUserId={session.user.userId} />
      <ClinicBoardManager />
      <ResourceEditorPanel />
    </div>
  );
}
