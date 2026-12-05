import { NextResponse } from "next/server";
import { errorResponse } from "@/lib/api-response";
import { getCurrentUserWithProfile } from "@/modules/auth/service";
import { requireSession } from "@/modules/auth/session";

export async function GET() {
  try {
    const session = await requireSession();
    const profile = await getCurrentUserWithProfile(session.user.userId);
    return NextResponse.json(profile, { status: 200 });
  } catch (error) {
    return errorResponse(error);
  }
}
