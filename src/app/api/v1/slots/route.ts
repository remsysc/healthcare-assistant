import { NextResponse } from "next/server";
import { errorResponse, parseJsonBody } from "@/lib/api-response";
import {
  createSlotSchema,
  listSlotsQuerySchema,
} from "@/modules/appointments/schemas";
import {
  createAvailabilitySlot,
  listSlots,
} from "@/modules/appointments/service";
import { requireSession } from "@/modules/auth/session";

export async function GET(request: Request) {
  try {
    const session = await requireSession();
    const url = new URL(request.url);
    const query = listSlotsQuerySchema.parse({
      from: url.searchParams.get("from") ?? undefined,
      to: url.searchParams.get("to") ?? undefined,
      professionalId: url.searchParams.get("professionalId") ?? undefined,
      includeBooked: url.searchParams.get("includeBooked") ?? undefined,
      includePast: url.searchParams.get("includePast") ?? undefined,
    });
    const result = await listSlots(session.user, query);
    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireSession();
    const input = await parseJsonBody(request, createSlotSchema);
    const result = await createAvailabilitySlot(session.user, input);
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
