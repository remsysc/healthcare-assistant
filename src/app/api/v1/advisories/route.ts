import { NextResponse } from "next/server";
import { errorResponse, extractClientIp, parseJsonBody } from "@/lib/api-response";
import {
  createAdvisorySchema,
  listAdvisoriesQuerySchema,
} from "@/modules/advisories/schemas";
import { createAdvisory, listAdvisories } from "@/modules/advisories/service";
import { getOptionalSession, requireSession } from "@/modules/auth/session";

export async function GET(request: Request) {
  try {
    const session = await getOptionalSession();
    const url = new URL(request.url);
    const query = listAdvisoriesQuerySchema.parse({
      category: url.searchParams.get("category") || undefined,
      includeUnpublished: url.searchParams.get("includeUnpublished") ?? undefined,
    });
    const result = await listAdvisories(session?.user ?? null, query);
    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireSession();
    const input = await parseJsonBody(request, createAdvisorySchema);
    const result = await createAdvisory(session.user, input, {
      ipAddress: extractClientIp(request),
    });
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
