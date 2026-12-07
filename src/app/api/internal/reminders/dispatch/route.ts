import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { UnauthorizedError } from "@/core/errors";
import { errorResponse } from "@/lib/api-response";
import { getEnv } from "@/lib/env";
import { dispatchRemindersBodySchema } from "@/modules/reminders/schemas";
import { dispatchDueReminders } from "@/modules/reminders/service";

function isValidInternalSecret(provided: string | null, expected?: string): boolean {
  if (!provided || !expected) {
    return false;
  }
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  if (a.length !== b.length) {
    return false;
  }
  return timingSafeEqual(a, b);
}

export async function POST(request: Request) {
  try {
    const env = getEnv();
    const provided = request.headers.get("x-internal-secret");
    if (!isValidInternalSecret(provided, env.INTERNAL_CRON_SECRET)) {
      throw new UnauthorizedError("Invalid internal cron secret");
    }

    let now: Date | undefined;
    if (env.NODE_ENV !== "production") {
      try {
        const rawText = await request.text();
        if (rawText.trim().length > 0) {
          const parsed = dispatchRemindersBodySchema.parse(JSON.parse(rawText));
          now = parsed?.now;
        }
      } catch {
        now = undefined;
      }
    }

    const result = await dispatchDueReminders({ now });
    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    return errorResponse(error);
  }
}
