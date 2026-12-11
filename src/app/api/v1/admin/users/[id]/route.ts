import { NextResponse } from "next/server";
import { errorResponse, extractClientIp, parseJsonBody } from "@/lib/api-response";
import { updateAdminUserSchema } from "@/modules/admin/schemas";
import { updateAdminUser } from "@/modules/admin/service";
import { requireSession } from "@/modules/auth/session";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireSession();
    const { id } = await context.params;
    const input = await parseJsonBody(request, updateAdminUserSchema);
    const result = await updateAdminUser(session.user, id, input, {
      ipAddress: extractClientIp(request),
    });
    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    return errorResponse(error);
  }
}
