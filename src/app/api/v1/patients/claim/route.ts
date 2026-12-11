import { NextResponse } from "next/server";
import { errorResponse, extractClientIp, parseJsonBody } from "@/lib/api-response";
import { requireSession } from "@/modules/auth/session";
import { claimPatientSchema } from "@/modules/patients/schemas";
import { claimPatientProfile } from "@/modules/patients/service";

export async function POST(request: Request) {
  try {
    const session = await requireSession();
    const input = await parseJsonBody(request, claimPatientSchema);
    const result = await claimPatientProfile(session.user, input, {
      ipAddress: extractClientIp(request),
    });
    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    return errorResponse(error);
  }
}
