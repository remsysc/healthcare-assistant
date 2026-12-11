import { NextResponse } from "next/server";
import { errorResponse, parseJsonBody } from "@/lib/api-response";
import { requireSession } from "@/modules/auth/session";
import { logDoseSchema } from "@/modules/reminders/schemas";
import { logMedicationDose } from "@/modules/reminders/service";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireSession();
    const { id } = await context.params;
    const input = await parseJsonBody(request, logDoseSchema);
    const result = await logMedicationDose(session.user, id, input);
    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    return errorResponse(error);
  }
}
