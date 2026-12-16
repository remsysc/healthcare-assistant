import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { RoleShell } from "@/components/layout/role-shell";
import { getOptionalSession } from "@/modules/auth/session";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  const session = await getOptionalSession();
  if (!session) {
    redirect("/login");
  }

  return (
    <div className="flex w-full flex-1 flex-col">
      <RoleShell user={session.user}>{children}</RoleShell>
    </div>
  );
}
