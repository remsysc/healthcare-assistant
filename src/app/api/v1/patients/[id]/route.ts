import { NextResponse } from "next/server";
import { errorResponse, extractClientIp, parseJsonBody } from "@/lib/api-response";
import { requireSession } from "@/modules/auth/session";
import { updatePatientSchema } from "@/modules/patients/schemas";
import { getPatientDetail, updatePatientProfile } from "@/modules/patients/service";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireSession();
    const { id } = await context.params;
    const result = await getPatientDetail(session.user, id, {
      ipAddress: extractClientIp(request),
    });
    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireSession();
    const { id } = await context.params;
    const input = await parseJsonBody(request, updatePatientSchema);
    const result = await updatePatientProfile(session.user, id, input, {
      ipAddress: extractClientIp(request),
    });
    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    return errorResponse(error);
  }
}
