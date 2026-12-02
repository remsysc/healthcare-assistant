import { NextResponse } from "next/server";
import { errorResponse } from "@/lib/api-response";
import { getHealthSnapshot } from "@/modules/health/service";

export async function GET() {
  try {
    const snapshot = getHealthSnapshot();
    return NextResponse.json(snapshot, { status: 200 });
  } catch (error) {
    return errorResponse(error);
  }
}
