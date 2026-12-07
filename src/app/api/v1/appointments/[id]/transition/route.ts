import { NextResponse } from "next/server";
import { errorResponse, parseJsonBody } from "@/lib/api-response";
import { transitionAppointmentSchema } from "@/modules/appointments/schemas";
import { transitionAppointment } from "@/modules/appointments/service";
import { requireSession } from "@/modules/auth/session";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireSession();
    const { id } = await context.params;
    const input = await parseJsonBody(request, transitionAppointmentSchema);
    const result = await transitionAppointment(session.user, id, input);
    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    return errorResponse(error);
  }
}
