import { NextResponse } from "next/server";
import { errorResponse, extractClientIp, parseJsonBody } from "@/lib/api-response";
import { requireSession } from "@/modules/auth/session";
import {
  createReferralSchema,
  listReferralsQuerySchema,
} from "@/modules/referrals/schemas";
import { createReferral, listReferrals } from "@/modules/referrals/service";

export async function GET(request: Request) {
  try {
    const session = await requireSession();
    const url = new URL(request.url);
    const query = listReferralsQuerySchema.parse({
      patientId: url.searchParams.get("patientId") ?? undefined,
      status: url.searchParams.get("status") ?? undefined,
    });
    const result = await listReferrals(session.user, query);
    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireSession();
    const input = await parseJsonBody(request, createReferralSchema);
    const result = await createReferral(session.user, input, {
      ipAddress: extractClientIp(request),
    });
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
