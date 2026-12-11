import { NextResponse } from "next/server";
import { errorResponse, extractClientIp, parseJsonBody } from "@/lib/api-response";
import { getOptionalSession, requireSession } from "@/modules/auth/session";
import {
  createResourceSchema,
  listResourcesQuerySchema,
} from "@/modules/resources/schemas";
import { createResource, listResources } from "@/modules/resources/service";

export async function GET(request: Request) {
  try {
    const session = await getOptionalSession();
    const url = new URL(request.url);
    const query = listResourcesQuerySchema.parse({
      category: url.searchParams.get("category") || undefined,
      q: url.searchParams.get("q") || undefined,
      includeDrafts: url.searchParams.get("includeDrafts") ?? undefined,
    });
    const result = await listResources(session?.user ?? null, query);
    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireSession();
    const input = await parseJsonBody(request, createResourceSchema);
    const result = await createResource(session.user, input, {
      ipAddress: extractClientIp(request),
    });
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
