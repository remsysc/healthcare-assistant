import { NextResponse } from "next/server";
import { errorResponse, parseJsonBody } from "@/lib/api-response";
import { requireSession } from "@/modules/auth/session";
import {
  subscribePushSchema,
  unsubscribePushSchema,
} from "@/modules/push/schemas";
import {
  getPushStatus,
  subscribePush,
  unsubscribePush,
} from "@/modules/push/service";

export async function GET() {
  try {
    const session = await requireSession();
    const result = await getPushStatus(session.user);
    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireSession();
    const input = await parseJsonBody(request, subscribePushSchema);
    const result = await subscribePush(session.user, input);
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(request: Request) {
  try {
    const session = await requireSession();
    const input = await parseJsonBody(request, unsubscribePushSchema);
    const result = await unsubscribePush(session.user, input);
    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    return errorResponse(error);
  }
}
