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
