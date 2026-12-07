import { NextResponse } from "next/server";
import { errorResponse } from "@/lib/api-response";
import { requireSession } from "@/modules/auth/session";
import { listPrescriptionsQuerySchema } from "@/modules/prescriptions/schemas";
import { listPrescriptions } from "@/modules/prescriptions/service";

export async function GET(request: Request) {
  try {
    const session = await requireSession();
    const url = new URL(request.url);
    const query = listPrescriptionsQuerySchema.parse({
      mine: url.searchParams.get("mine") ?? undefined,
      patientId: url.searchParams.get("patientId") ?? undefined,
    });
    const result = await listPrescriptions(session.user, query);
    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    return errorResponse(error);
  }
}
