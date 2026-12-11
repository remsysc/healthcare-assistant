import { NextResponse } from "next/server";
import { errorResponse, extractClientIp } from "@/lib/api-response";
import { requireSession } from "@/modules/auth/session";
import { verifyPrescriptionByReferenceCode } from "@/modules/prescriptions/service";

export async function GET(
  request: Request,
  context: { params: Promise<{ referenceCode: string }> }
) {
  try {
    const session = await requireSession();
    const { referenceCode } = await context.params;
    const result = await verifyPrescriptionByReferenceCode(
      session.user,
      referenceCode,
      { ipAddress: extractClientIp(request) }
    );
    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    return errorResponse(error);
  }
}
