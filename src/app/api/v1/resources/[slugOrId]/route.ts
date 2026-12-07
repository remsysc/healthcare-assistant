import { NextResponse } from "next/server";
import { errorResponse, extractClientIp, parseJsonBody } from "@/lib/api-response";
import { requireSession } from "@/modules/auth/session";
import { updateResourceSchema } from "@/modules/resources/schemas";
import { getResourceBySlug, updateResource } from "@/modules/resources/service";

export async function GET(
  _request: Request,
  context: { params: Promise<{ slugOrId: string }> }
) {
  try {
    const session = await requireSession();
    const { slugOrId } = await context.params;
    const result = await getResourceBySlug(session.user, slugOrId);
    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ slugOrId: string }> }
) {
  try {
    const session = await requireSession();
    const { slugOrId } = await context.params;
    const input = await parseJsonBody(request, updateResourceSchema);
    const result = await updateResource(session.user, slugOrId, input, {
      ipAddress: extractClientIp(request),
    });
    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    return errorResponse(error);
  }
}
