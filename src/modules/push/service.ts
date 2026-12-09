import { assertAuthorized, type ActorContext } from "@/core/auth/rbac";
import { db } from "@/lib/db";
import { getVapidPublicKey } from "@/lib/web-push";
import type {
  SubscribePushInput,
  UnsubscribePushInput,
} from "@/modules/push/schemas";

export async function getPushStatus(actor: ActorContext) {
  assertAuthorized(actor, "push:manage");

  const subscribedCount = await db.pushSubscription.count({
    where: { userId: actor.userId },
  });

  return {
    vapidPublicKey: getVapidPublicKey(),
    subscribedCount,
  };
}

export async function subscribePush(
  actor: ActorContext,
  input: SubscribePushInput
) {
  assertAuthorized(actor, "push:manage");

  const subscription = await db.pushSubscription.upsert({
    where: { endpoint: input.endpoint },
    update: {
      userId: actor.userId,
      p256dh: input.keys.p256dh,
      auth: input.keys.auth,
    },
    create: {
      userId: actor.userId,
      endpoint: input.endpoint,
      p256dh: input.keys.p256dh,
      auth: input.keys.auth,
    },
    select: {
      id: true,
      endpoint: true,
      createdAt: true,
    },
  });

  return { subscription };
}

export interface PushSubscriptionRecord {
  id: string;
  userId: string;
  endpoint: string;
  p256dh: string;
  auth: string;
}

export async function listPushSubscriptionsByUserIds(
  userIds: string[]
): Promise<Map<string, PushSubscriptionRecord[]>> {
  const map = new Map<string, PushSubscriptionRecord[]>();
  if (userIds.length === 0) {
    return map;
  }

  const rows = await db.pushSubscription.findMany({
    where: { userId: { in: userIds } },
    select: {
      id: true,
      userId: true,
      endpoint: true,
      p256dh: true,
      auth: true,
    },
  });

  for (const row of rows) {
    const existing = map.get(row.userId);
    if (existing) {
      existing.push(row);
    } else {
      map.set(row.userId, [row]);
    }
  }

  return map;
}

export async function prunePushSubscriptions(
  subscriptionIds: string[]
): Promise<number> {
  if (subscriptionIds.length === 0) {
    return 0;
  }

  const deleted = await db.pushSubscription.deleteMany({
    where: { id: { in: subscriptionIds } },
  });

  return deleted.count;
}

export async function unsubscribePush(
  actor: ActorContext,
  input: UnsubscribePushInput
) {
  assertAuthorized(actor, "push:manage");

  const deleted = await db.pushSubscription.deleteMany({
    where: {
      userId: actor.userId,
      endpoint: input.endpoint,
    },
  });

  return { removed: deleted.count > 0 };
}
