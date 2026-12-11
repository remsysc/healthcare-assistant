import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { errorResponse, extractClientIp } from "@/lib/api-response";
import { logoutUser } from "@/modules/auth/service";
import { buildExpiredCookieOptions, SESSION_COOKIE_NAME } from "@/modules/auth/session";

export async function POST(request: Request) {
  try {
    const cookieStore = await cookies();
    const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;

    await logoutUser(rawToken, {
      ipAddress: extractClientIp(request),
    });

    const response = NextResponse.json({ ok: true }, { status: 200 });
    response.cookies.set(SESSION_COOKIE_NAME, "", buildExpiredCookieOptions());
    return response;
  } catch (error) {
    return errorResponse(error);
  }
}
