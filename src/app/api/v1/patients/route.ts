import { NextResponse } from "next/server";
import { errorResponse, extractClientIp, parseJsonBody } from "@/lib/api-response";
import { requireSession } from "@/modules/auth/session";
import { createWalkInPatientSchema } from "@/modules/patients/schemas";
import { createWalkInPatient } from "@/modules/patients/service";

export async function POST(request: Request) {
  try {
    const session = await requireSession();
    const input = await parseJsonBody(request, createWalkInPatientSchema);
    const result = await createWalkInPatient(session.user, input, {
      ipAddress: extractClientIp(request),
    });
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
