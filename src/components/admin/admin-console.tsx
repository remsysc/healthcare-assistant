"use client";

import { Activity, FileText, UserPlus, Users } from "lucide-react";
import { useCallback, useEffect, useState, type FormEvent } from "react";

interface AdminUserRow {
  id: string;
  email: string;
  fullName: string;
  role: "CITIZEN" | "BHW" | "PROFESSIONAL" | "ADMIN";
  status: "ACTIVE" | "DEACTIVATED";
  createdAt: string;
}

interface AuditLogRow {
  id: string;
  action: string;
  actorRole: string | null;
  resourceType: string;
  resourceId: string;
  createdAt: string;
  actor: {
    email: string;
    fullName: string;
  } | null;
}

interface AdminHealthPayload {
  status: string;
  dbLatencyMs: number;
  patientCount: number;
  activePrescriptions: number;
  lastReminderTickAt: string | null;
  usersByRoleStatus: Array<{ role: string; status: string; count: number }>;
  notificationsByStatus: Array<{ status: string; count: number }>;
}

export function AdminConsole({ currentUserId }: { currentUserId: string }) {
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [logs, setLogs] = useState<AuditLogRow[]>([]);
  const [health, setHealth] = useState<AdminHealthPayload | null>(null);
  const [actionFilter, setActionFilter] = useState("");
  const [resourceFilter, setResourceFilter] = useState("");
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"CITIZEN" | "BHW" | "PROFESSIONAL" | "ADMIN">(
    "BHW"
  );
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    try {
      const logParams = new URLSearchParams();
      if (actionFilter.trim()) {
        logParams.set("action", actionFilter.trim());
      }
      if (resourceFilter.trim()) {
        logParams.set("resourceType", resourceFilter.trim());
      }
      const qs = logParams.toString();

      const [usersRes, logsRes, healthRes] = await Promise.all([
        fetch("/api/v1/admin/users"),
        fetch(`/api/v1/admin/audit-logs${qs ? `?${qs}` : ""}`),
        fetch("/api/v1/admin/health"),
      ]);

      if (usersRes.ok) {
        const usersData = (await usersRes.json()) as { users?: AdminUserRow[] };
        setUsers(usersData.users ?? []);
      }
      if (logsRes.ok) {
        const logsData = (await logsRes.json()) as { logs?: AuditLogRow[] };
        setLogs(logsData.logs ?? []);
      }
      if (healthRes.ok) {
        const healthData = (await healthRes.json()) as AdminHealthPayload;
        setHealth(healthData);
      }
    } catch {
      setError("Network error while loading admin console.");
    }
  }, [actionFilter, resourceFilter]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  async function handleCreateUser(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setFeedback(null);
    try {
      const response = await fetch("/api/v1/admin/users", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, fullName, password, role }),
      });
      const data = (await response.json()) as {
        user?: AdminUserRow;
        error?: { message?: string };
      };
      if (!response.ok || !data.user) {
        setError(data.error?.message ?? "Unable to create user.");
        return;
      }
      setEmail("");
      setFullName("");
      setPassword("");
      setFeedback(`Created user ${data.user.email} (${data.user.role}).`);
      await loadAll();
    } catch {
      setError("Network error while creating user.");
    }
  }

  async function handlePatchUser(
    userId: string,
    patch: { role?: AdminUserRow["role"]; status?: AdminUserRow["status"] }
  ) {
    setError(null);
    setFeedback(null);
    const response = await fetch(`/api/v1/admin/users/${userId}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(patch),
    });
    const data = (await response.json()) as { error?: { message?: string } };
    if (!response.ok) {
      setError(data.error?.message ?? "Unable to update user.");
      return;
    }
    setFeedback("User account updated.");
    await loadAll();
  }

  return (
    <div className="space-y-4">
      <section
        id="health"
        className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-3"
      >
        <div className="flex items-center gap-2">
          <Activity className="h-5 w-5 text-teal-700" aria-hidden="true" />
          <h2 className="text-base font-bold text-slate-900">System operations health</h2>
        </div>

        {health ? (
          <div className="grid gap-3 sm:grid-cols-4 text-xs">
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <p className="font-semibold uppercase text-slate-600">DB ping</p>
              <p className="mt-1 text-lg font-bold text-slate-900">
                {health.dbLatencyMs} ms
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <p className="font-semibold uppercase text-slate-600">Patients</p>
              <p className="mt-1 text-lg font-bold text-slate-900">
                {health.patientCount}
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <p className="font-semibold uppercase text-slate-600">Active Rx</p>
              <p className="mt-1 text-lg font-bold text-slate-900">
                {health.activePrescriptions}
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <p className="font-semibold uppercase text-slate-600">Last reminder tick</p>
              <p className="mt-1 font-mono text-xs font-semibold text-slate-900">
                {health.lastReminderTickAt
                  ? new Date(health.lastReminderTickAt).toLocaleString()
                  : "Never"}
              </p>
            </div>
          </div>
        ) : null}
      </section>

      <section
        id="users"
        className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-4"
      >
        <div className="flex items-center gap-2">
          <Users className="h-5 w-5 text-teal-700" aria-hidden="true" />
          <h2 className="text-base font-bold text-slate-900">User & RBAC management</h2>
        </div>

        <form onSubmit={handleCreateUser} className="grid gap-2 sm:grid-cols-5">
          <input
            type="email"
            required
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
          />
          <input
            type="text"
            required
            placeholder="Full name"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
          />
          <input
            type="password"
            required
            minLength={8}
            placeholder="Password (min 8)"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
          />
          <select
            value={role}
            onChange={(e) =>
              setRole(e.target.value as "CITIZEN" | "BHW" | "PROFESSIONAL" | "ADMIN")
            }
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
          >
            <option value="CITIZEN">CITIZEN</option>
            <option value="BHW">BHW</option>
            <option value="PROFESSIONAL">PROFESSIONAL</option>
            <option value="ADMIN">ADMIN</option>
          </select>
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800"
          >
            <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Create user</span>
          </button>
        </form>

        {error ? (
          <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800">
            {error}
          </p>
        ) : null}
        {feedback ? (
          <p className="rounded-lg border border-teal-200 bg-teal-50 px-3 py-2 text-xs font-medium text-teal-900">
            {feedback}
          </p>
        ) : null}

        <div className="space-y-2">
          {users.map((user) => (
            <div
              key={user.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
            >
              <div>
                <p className="font-semibold text-slate-900">
                  {user.fullName}{" "}
                  <span className="font-mono text-slate-600">({user.email})</span>
                </p>
                <p className="text-slate-600">Status: {user.status}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label={`Role for ${user.email}`}
                  disabled={user.id === currentUserId}
                  value={user.role}
                  onChange={(e) =>
                    void handlePatchUser(user.id, {
                      role: e.target.value as AdminUserRow["role"],
                    })
                  }
                  className="rounded border border-slate-300 bg-white px-2 py-1 text-xs disabled:opacity-60"
                >
                  <option value="CITIZEN">CITIZEN</option>
                  <option value="BHW">BHW</option>
                  <option value="PROFESSIONAL">PROFESSIONAL</option>
                  <option value="ADMIN">ADMIN</option>
                </select>

                {user.id !== currentUserId ? (
                  <button
                    type="button"
                    onClick={() =>
                      void handlePatchUser(user.id, {
                        status: user.status === "ACTIVE" ? "DEACTIVATED" : "ACTIVE",
                      })
                    }
                    className={`rounded px-2.5 py-1 text-[11px] font-semibold ${
                      user.status === "ACTIVE"
                        ? "border border-red-300 bg-white text-red-700 hover:bg-red-50"
                        : "bg-teal-700 text-white hover:bg-teal-800"
                    }`}
                  >
                    {user.status === "ACTIVE" ? "Deactivate" : "Reactivate"}
                  </button>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section
        id="audit"
        className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <FileText className="h-5 w-5 text-teal-700" aria-hidden="true" />
            <h2 className="text-base font-bold text-slate-900">Append-only audit log</h2>
          </div>
          <div className="flex flex-wrap gap-2">
            <input
              type="text"
              placeholder="Filter action (e.g. PATIENT_RECORD_VIEWED)"
              value={actionFilter}
              onChange={(e) => setActionFilter(e.target.value)}
              className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs"
            />
            <input
              type="text"
              placeholder="Resource type"
              value={resourceFilter}
              onChange={(e) => setResourceFilter(e.target.value)}
              className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs"
            />
          </div>
        </div>

        <div className="divide-y divide-slate-200 text-xs">
          {logs.length === 0 ? (
            <p className="py-2 text-slate-600">No audit events match the filter.</p>
          ) : (
            logs.map((entry) => (
              <div
                key={entry.id}
                className="flex flex-wrap items-center justify-between gap-2 py-2"
              >
                <span className="font-mono font-bold text-slate-900">{entry.action}</span>
                <span className="text-slate-700">
                  {entry.actor?.email ?? entry.actorRole ?? "SYSTEM"} &rarr;{" "}
                  {entry.resourceType}:{entry.resourceId}
                </span>
                <span className="text-slate-500">
                  {new Date(entry.createdAt).toLocaleString()}
                </span>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
