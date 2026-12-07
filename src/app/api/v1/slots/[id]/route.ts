import { NextResponse } from "next/server";
import { errorResponse, parseJsonBody } from "@/lib/api-response";
import { updateSlotSchema } from "@/modules/appointments/schemas";
import {
  deleteAvailabilitySlot,
  updateAvailabilitySlot,
} from "@/modules/appointments/service";
import { requireSession } from "@/modules/auth/session";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireSession();
    const { id } = await context.params;
    const input = await parseJsonBody(request, updateSlotSchema);
    const result = await updateAvailabilitySlot(session.user, id, input);
    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireSession();
    const { id } = await context.params;
    const result = await deleteAvailabilitySlot(session.user, id);
    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    return errorResponse(error);
  }
}
