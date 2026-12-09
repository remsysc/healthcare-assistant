import { sendMedicationReminderEmail } from "@/lib/mailer";
import { isWebPushConfigured, sendWebPushNotification } from "@/lib/web-push";

export interface EmailReminderPayload {
  to: string;
  patientName: string;
  medicationName: string;
  dosage: string;
  scheduledFor: Date;
}

export interface PushSubscriptionTarget {
  id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
}

export interface PushMessagePayload {
  title: string;
  body: string;
  url?: string;
}

export interface NotificationTransport {
  sendReminderEmail: (payload: EmailReminderPayload) => Promise<void>;
  isWebPushConfigured: () => boolean;
  sendWebPush: (
    subscription: PushSubscriptionTarget,
    payload: PushMessagePayload
  ) => Promise<void>;
}

export const defaultNotificationTransport: NotificationTransport = {
  sendReminderEmail: (payload) => sendMedicationReminderEmail(payload),
  isWebPushConfigured: () => isWebPushConfigured(),
  sendWebPush: (subscription, payload) =>
    sendWebPushNotification(subscription, payload),
};
