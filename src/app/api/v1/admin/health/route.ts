import { NextResponse } from "next/server";
import { errorResponse } from "@/lib/api-response";
import { getAdminSystemHealth } from "@/modules/admin/service";
import { requireSession } from "@/modules/auth/session";

export async function GET() {
  try {
    const session = await requireSession();
    const result = await getAdminSystemHealth(session.user);
    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    return errorResponse(error);
  }
}
