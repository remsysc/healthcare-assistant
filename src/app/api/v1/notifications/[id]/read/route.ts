import { NextResponse } from "next/server";
import { errorResponse } from "@/lib/api-response";
import { requireSession } from "@/modules/auth/session";
import { markNotificationRead } from "@/modules/notifications/service";

export async function PATCH(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireSession();
    const { id } = await context.params;
    const result = await markNotificationRead(session.user, id);
    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    return errorResponse(error);
  }
}
