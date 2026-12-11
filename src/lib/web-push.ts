import * as webpush from "web-push";
import { getEnv } from "@/lib/env";

export function isWebPushConfigured(): boolean {
  const env = getEnv();
  return Boolean(
    env.VAPID_PUBLIC_KEY &&
      env.VAPID_PUBLIC_KEY.length > 0 &&
      env.VAPID_PRIVATE_KEY &&
      env.VAPID_PRIVATE_KEY.length > 0
  );
}

export function getVapidPublicKey(): string | null {
  const env = getEnv();
  return env.VAPID_PUBLIC_KEY && env.VAPID_PUBLIC_KEY.length > 0
    ? env.VAPID_PUBLIC_KEY
    : null;
}

export async function sendWebPushNotification(
  subscription: {
    endpoint: string;
    p256dh: string;
    auth: string;
  },
  payload: {
    title: string;
    body: string;
    url?: string;
  }
): Promise<void> {
  const env = getEnv();
  if (!env.VAPID_PUBLIC_KEY || !env.VAPID_PRIVATE_KEY) {
    throw new Error("VAPID keys are not configured");
  }

  webpush.setVapidDetails(
    env.VAPID_SUBJECT,
    env.VAPID_PUBLIC_KEY,
    env.VAPID_PRIVATE_KEY
  );

  await webpush.sendNotification(
    {
      endpoint: subscription.endpoint,
      keys: {
        p256dh: subscription.p256dh,
        auth: subscription.auth,
      },
    },
    JSON.stringify(payload)
  );
}
