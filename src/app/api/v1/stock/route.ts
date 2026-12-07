import { NextResponse } from "next/server";
import { errorResponse, extractClientIp, parseJsonBody } from "@/lib/api-response";
import { getOptionalSession, requireSession } from "@/modules/auth/session";
import { createStockItemSchema, listStockQuerySchema } from "@/modules/stock/schemas";
import { createStockItem, listStockItems } from "@/modules/stock/service";

export async function GET(request: Request) {
  try {
    const session = await getOptionalSession();
    const url = new URL(request.url);
    const query = listStockQuerySchema.parse({
      category: url.searchParams.get("category") || undefined,
      includeUnpublished: url.searchParams.get("includeUnpublished") ?? undefined,
    });
    const result = await listStockItems(session?.user ?? null, query);
    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireSession();
    const input = await parseJsonBody(request, createStockItemSchema);
    const result = await createStockItem(session.user, input, {
      ipAddress: extractClientIp(request),
    });
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
