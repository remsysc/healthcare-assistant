import { NextResponse } from "next/server";
import { errorResponse, extractClientIp, parseJsonBody } from "@/lib/api-response";
import { loginInputSchema } from "@/modules/auth/schemas";
import { loginUser } from "@/modules/auth/service";
import { buildSessionCookieOptions, SESSION_COOKIE_NAME } from "@/modules/auth/session";

export async function POST(request: Request) {
  try {
    const input = await parseJsonBody(request, loginInputSchema);
    const result = await loginUser(input, {
      ipAddress: extractClientIp(request),
    });

    const response = NextResponse.json(
      {
        user: result.user,
        patientProfile: result.patientProfile,
      },
      { status: 200 }
    );

    response.cookies.set(
      SESSION_COOKIE_NAME,
      result.rawToken,
      buildSessionCookieOptions(result.expiresAt)
    );

    return response;
  } catch (error) {
    return errorResponse(error);
  }
}
