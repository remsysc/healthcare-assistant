import { NextResponse } from "next/server";
import { errorResponse, parseJsonBody } from "@/lib/api-response";
import {
  createAppointmentSchema,
  listAppointmentsQuerySchema,
} from "@/modules/appointments/schemas";
import {
  listAppointments,
  requestAppointment,
} from "@/modules/appointments/service";
import { requireSession } from "@/modules/auth/session";

export async function GET(request: Request) {
  try {
    const session = await requireSession();
    const url = new URL(request.url);
    const query = listAppointmentsQuerySchema.parse({
      status: url.searchParams.get("status") ?? undefined,
      patientId: url.searchParams.get("patientId") ?? undefined,
      professionalId: url.searchParams.get("professionalId") ?? undefined,
      scope: url.searchParams.get("scope") ?? undefined,
      mine: url.searchParams.get("mine") ?? undefined,
    });
    const result = await listAppointments(session.user, query);
    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireSession();
    const input = await parseJsonBody(request, createAppointmentSchema);
    const result = await requestAppointment(session.user, input);
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
