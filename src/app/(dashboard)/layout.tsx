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
    <div className="mx-auto w-full max-w-screen-2xl px-4 py-6 sm:px-6 lg:px-10 lg:py-8">
      <RoleShell user={session.user}>{children}</RoleShell>
    </div>
  );
}
