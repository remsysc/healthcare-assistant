import { ShieldCheck } from "lucide-react";
import { redirect } from "next/navigation";
import { getRoleHomePath } from "@/core/auth/routes";
import { db } from "@/lib/db";
import { requireSession } from "@/modules/auth/session";

export const dynamic = "force-dynamic";

export default async function AdminWorkspacePage() {
  const session = await requireSession();
  if (session.user.role !== "ADMIN") {
    redirect(getRoleHomePath(session.user.role));
  }

  const [activeUsers, activeSessions, recentAudits] = await Promise.all([
    db.user.count({ where: { status: "ACTIVE" } }),
    db.session.count({ where: { expiresAt: { gt: new Date() } } }),
    db.auditLog.findMany({
      take: 5,
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        action: true,
        actorRole: true,
        resourceType: true,
        createdAt: true,
      },
    }),
  ]);

  return (
    <div className="space-y-4">
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex items-center gap-2.5">
          <ShieldCheck className="h-5 w-5 text-teal-700" aria-hidden="true" />
          <h1 className="text-lg font-bold text-slate-900">System Administrator console</h1>
        </div>
        <p className="mt-1 text-sm text-slate-600">
          RBAC user governance, system operations health, and append-only audit logs.
        </p>

        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
            <p className="text-[11px] font-semibold uppercase text-slate-600">Active accounts</p>
            <p className="mt-1 text-xl font-bold text-slate-900">{activeUsers}</p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
            <p className="text-[11px] font-semibold uppercase text-slate-600">Active sessions</p>
            <p className="mt-1 text-xl font-bold text-slate-900">{activeSessions}</p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
            <p className="text-[11px] font-semibold uppercase text-slate-600">Week 8 target</p>
            <p className="mt-1 text-xs font-medium text-slate-700">
              Full user CRUD, role assignment, and filterable audit UI arrive in Week 8.
            </p>
          </div>
        </div>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <h2 className="text-sm font-semibold text-slate-900">Recent audit events</h2>
        {recentAudits.length > 0 ? (
          <ul className="mt-3 divide-y divide-slate-200 text-xs">
            {recentAudits.map((entry) => (
              <li key={entry.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span className="font-mono font-semibold text-slate-900">{entry.action}</span>
                <span className="text-slate-600">
                  {entry.actorRole ?? "ANON"} &rarr; {entry.resourceType}
                </span>
                <span className="text-slate-500">{entry.createdAt.toISOString()}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-xs text-slate-600">No audit events recorded yet.</p>
        )}
      </section>
    </div>
  );
}
