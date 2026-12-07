import { NextResponse } from "next/server";
import { errorResponse, extractClientIp } from "@/lib/api-response";
import { requireSession } from "@/modules/auth/session";
import { scheduleQuerySchema } from "@/modules/reminders/schemas";
import { getMedicationSchedule } from "@/modules/reminders/service";

export async function GET(request: Request) {
  try {
    const session = await requireSession();
    const url = new URL(request.url);
    const query = scheduleQuerySchema.parse({
      date: url.searchParams.get("date") ?? undefined,
      patientId: url.searchParams.get("patientId") ?? undefined,
    });
    const result = await getMedicationSchedule(session.user, query, {
      ipAddress: extractClientIp(request),
    });
    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    return errorResponse(error);
  }
}
