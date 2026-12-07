import { Activity, ShieldCheck, Users } from "lucide-react";
import { redirect } from "next/navigation";
import { AdminConsole } from "@/components/admin/admin-console";
import { ClinicBoardManager } from "@/components/clinic-board/clinic-board-manager";
import { ResourceEditorPanel } from "@/components/resources/resource-editor-panel";
import { getRoleHomePath } from "@/core/auth/routes";
import { db } from "@/lib/db";
import { requireSession } from "@/modules/auth/session";

export const dynamic = "force-dynamic";

export default async function AdminWorkspacePage() {
  const session = await requireSession();
  if (session.user.role !== "ADMIN") {
    redirect(getRoleHomePath(session.user.role));
  }

  const [activeUsers, activeSessions, totalAudits] = await Promise.all([
    db.user.count({ where: { status: "ACTIVE" } }),
    db.session.count({ where: { expiresAt: { gt: new Date() } } }),
    db.auditLog.count(),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <span className="font-label text-xs font-semibold uppercase tracking-wider text-primary-container">
            City Health Operations
          </span>
          <h1 className="mt-1 font-display text-2xl font-bold text-on-surface">
            System Operations &amp; Access Control
          </h1>
          <p className="mt-1 text-sm text-on-surface-variant">
            Cabuyao LGU Barangay Health Center &bull; RBAC user governance and append-only RA 10173 audit logs.
          </p>
        </div>
        <div className="inline-flex items-center gap-2 self-start rounded-full bg-tertiary-fixed/70 px-3.5 py-2 font-label text-xs font-semibold text-on-tertiary-fixed">
          <span className="h-2 w-2 rounded-full bg-tertiary" />
          <span>System Healthy</span>
        </div>
      </div>

      <section
        aria-label="Administrator summary metrics"
        className="grid gap-4 sm:grid-cols-3"
      >
        <div className="rounded-2xl border border-outline-variant/60 bg-surface-container-lowest p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="font-label text-xs font-semibold text-on-surface-variant">
              Active Accounts
            </span>
            <Users className="h-4 w-4 text-primary" aria-hidden="true" />
          </div>
          <p className="mt-2 font-display text-2xl font-bold text-on-surface tabular-nums">
            {activeUsers}
          </p>
        </div>
        <div className="rounded-2xl border border-outline-variant/60 bg-surface-container-lowest p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="font-label text-xs font-semibold text-on-surface-variant">
              Active Sessions
            </span>
            <Activity className="h-4 w-4 text-tertiary" aria-hidden="true" />
          </div>
          <p className="mt-2 font-display text-2xl font-bold text-on-surface tabular-nums">
            {activeSessions}
          </p>
        </div>
        <div className="rounded-2xl border border-outline-variant/60 bg-surface-container-lowest p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="font-label text-xs font-semibold text-on-surface-variant">
              PHI &amp; RBAC Audit Events
            </span>
            <ShieldCheck className="h-4 w-4 text-primary" aria-hidden="true" />
          </div>
          <p className="mt-2 font-display text-2xl font-bold text-on-surface tabular-nums">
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
