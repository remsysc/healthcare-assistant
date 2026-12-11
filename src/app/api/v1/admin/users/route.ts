import { NextResponse } from "next/server";
import { errorResponse, extractClientIp, parseJsonBody } from "@/lib/api-response";
import {
  createAdminUserSchema,
  listAdminUsersQuerySchema,
} from "@/modules/admin/schemas";
import { createAdminUser, listAdminUsers } from "@/modules/admin/service";
import { requireSession } from "@/modules/auth/session";

export async function GET(request: Request) {
  try {
    const session = await requireSession();
    const url = new URL(request.url);
    const query = listAdminUsersQuerySchema.parse({
      role: url.searchParams.get("role") || undefined,
      status: url.searchParams.get("status") || undefined,
      q: url.searchParams.get("q") || undefined,
    });
    const result = await listAdminUsers(session.user, query);
    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireSession();
    const input = await parseJsonBody(request, createAdminUserSchema);
    const result = await createAdminUser(session.user, input, {
      ipAddress: extractClientIp(request),
    });
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
