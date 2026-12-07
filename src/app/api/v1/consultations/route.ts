import { NextResponse } from "next/server";
import { errorResponse, extractClientIp, parseJsonBody } from "@/lib/api-response";
import { requireSession } from "@/modules/auth/session";
import {
  createConsultationSchema,
  listConsultationsQuerySchema,
} from "@/modules/consultations/schemas";
import {
  createConsultation,
  listConsultations,
} from "@/modules/consultations/service";

export async function GET(request: Request) {
  try {
    const session = await requireSession();
    const url = new URL(request.url);
    const query = listConsultationsQuerySchema.parse({
      patientId: url.searchParams.get("patientId") ?? undefined,
    });
    const result = await listConsultations(session.user, query, {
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
    const input = await parseJsonBody(request, createConsultationSchema);
    const result = await createConsultation(session.user, input, {
      ipAddress: extractClientIp(request),
    });
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
