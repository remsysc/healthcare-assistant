import { FileText, UserPlus, Users } from "lucide-react";
import { redirect } from "next/navigation";
import { getRoleHomePath } from "@/core/auth/routes";
import { db } from "@/lib/db";
import { requireSession } from "@/modules/auth/session";

export const dynamic = "force-dynamic";

export default async function BhwWorkspacePage() {
  const session = await requireSession();
  if (session.user.role !== "BHW") {
    redirect(getRoleHomePath(session.user.role));
  }

  const [patientCount, openReferrals] = await Promise.all([
    db.patientProfile.count(),
    db.referral.count({ where: { status: "OPEN" } }),
  ]);

  return (
    <div className="space-y-4">
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex items-center gap-2.5">
          <Users className="h-5 w-5 text-teal-700" aria-hidden="true" />
          <h1 className="text-lg font-bold text-slate-900">Barangay Health Worker workspace</h1>
        </div>
        <p className="mt-1 text-sm text-slate-600">
          Walk-in registration, claim codes, and lost prescription retrieval workflows.
        </p>

        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
            <p className="text-[11px] font-semibold uppercase text-slate-600">Registered patients</p>
            <p className="mt-1 text-xl font-bold text-slate-900">{patientCount}</p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
            <p className="text-[11px] font-semibold uppercase text-slate-600">Open referrals</p>
            <p className="mt-1 text-xl font-bold text-slate-900">{openReferrals}</p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase text-slate-600">
              <UserPlus className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
              <span>Week 2 &amp; Week 3</span>
            </div>
            <p className="mt-1 text-xs font-medium text-slate-700">
              Walk-in intake and PDF prescription retrieval endpoints unlock next.
            </p>
          </div>
        </div>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <FileText className="h-4 w-4 text-teal-700" aria-hidden="true" />
          <span>Active session guard</span>
        </div>
        <p className="mt-1 text-xs text-slate-600">
          Only authenticated BHW accounts can access this route. Citizens and unauthenticated users are redirected server-side.
        </p>
      </section>
    </div>
  );
}
