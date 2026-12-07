import { NextResponse } from "next/server";
import { errorResponse } from "@/lib/api-response";
import { listAuditLogsQuerySchema } from "@/modules/admin/schemas";
import { listAuditLogs } from "@/modules/admin/service";
import { requireSession } from "@/modules/auth/session";

export async function GET(request: Request) {
  try {
    const session = await requireSession();
    const url = new URL(request.url);
    const query = listAuditLogsQuerySchema.parse({
      actorId: url.searchParams.get("actorId") || undefined,
      action: url.searchParams.get("action") || undefined,
      resourceType: url.searchParams.get("resourceType") || undefined,
      from: url.searchParams.get("from") || undefined,
      to: url.searchParams.get("to") || undefined,
      page: url.searchParams.get("page") || undefined,
      pageSize: url.searchParams.get("pageSize") || undefined,
    });
    const result = await listAuditLogs(session.user, query);
    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    return errorResponse(error);
  }
}
