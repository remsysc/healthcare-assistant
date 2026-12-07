import { NextResponse } from "next/server";
import { errorResponse, extractClientIp } from "@/lib/api-response";
import { requireSession } from "@/modules/auth/session";
import { getPrescriptionById } from "@/modules/prescriptions/service";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireSession();
    const { id } = await context.params;
    const result = await getPrescriptionById(session.user, id, {
      ipAddress: extractClientIp(request),
    });
    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    return errorResponse(error);
  }
}
