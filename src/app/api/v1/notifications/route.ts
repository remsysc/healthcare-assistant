import { NextResponse } from "next/server";
import { errorResponse } from "@/lib/api-response";
import { requireSession } from "@/modules/auth/session";
import { listUserNotifications } from "@/modules/notifications/service";

export async function GET() {
  try {
    const session = await requireSession();
    const result = await listUserNotifications(session.user);
    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    return errorResponse(error);
  }
}
