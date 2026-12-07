import { NextResponse } from "next/server";
import { errorResponse, extractClientIp, parseJsonBody } from "@/lib/api-response";
import { requireSession } from "@/modules/auth/session";
import {
  createWalkInPatientSchema,
  searchPatientsQuerySchema,
} from "@/modules/patients/schemas";
import {
  createWalkInPatient,
  searchPatients,
} from "@/modules/patients/service";

export async function GET(request: Request) {
  try {
    const session = await requireSession();
    const url = new URL(request.url);
    const { q } = searchPatientsQuerySchema.parse({
      q: url.searchParams.get("q") ?? "",
    });
    const result = await searchPatients(session.user, q, {
      ipAddress: extractClientIp(request),
    });
    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    return errorResponse(error);
  }
}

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
