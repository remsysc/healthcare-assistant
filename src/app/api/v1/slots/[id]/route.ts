import { NextResponse } from "next/server";
import { errorResponse } from "@/lib/api-response";
import { deleteAvailabilitySlot } from "@/modules/appointments/service";
import { requireSession } from "@/modules/auth/session";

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
