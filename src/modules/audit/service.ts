import type { Prisma, PrismaClient, UserRole } from "@prisma/client";

export type AuditAction =
  | "AUTH_REGISTERED"
  | "AUTH_LOGIN_SUCCEEDED"
  | "AUTH_LOGIN_FAILED"
  | "AUTH_LOGOUT"
  | "PATIENT_CREATED"
  | "PATIENT_SEARCHED"
  | "PATIENT_RECORD_VIEWED"
  | "PATIENT_RECORD_UPDATED"
  | "CLAIM_CODE_ISSUED"
  | "PATIENT_CLAIMED"
  | "REFERRAL_CREATED"
  | "REFERRAL_UPDATED"
  | "PRESCRIPTION_VIEWED"
  | "PRESCRIPTION_UPDATED"
  | "PRESCRIPTION_VERIFIED"
  | "PRESCRIPTION_PDF_EXPORTED"
  | "CONSULTATION_CREATED"
  | "PRESCRIPTION_ISSUED"
  | "ADHERENCE_SUMMARY_VIEWED"
  | "RESOURCE_CREATED"
  | "RESOURCE_UPDATED"
  | "CLINIC_STOCK_CREATED"
  | "CLINIC_STOCK_UPDATED"
  | "CLINIC_STOCK_DELETED"
  | "HEALTH_ADVISORY_CREATED"
  | "HEALTH_ADVISORY_UPDATED"
  | "HEALTH_ADVISORY_DELETED"
  | "REMINDER_DISPATCH_RAN"
  | "ADMIN_USER_CREATED"
  | "ADMIN_USER_UPDATED"
  | "ADMIN_USER_ROLE_CHANGED"
  | "ADMIN_USER_DEACTIVATED";

export interface AuditEventInput {
  actorId: string | null;
  actorRole: UserRole | null;
  action: AuditAction;
  resourceType: string;
  resourceId: string;
  metadata?: Prisma.InputJsonValue;
  ipAddress?: string | null;
}

type AuditDbClient = Prisma.TransactionClient | PrismaClient;

export async function recordAuditEvent(
  client: AuditDbClient,
  event: AuditEventInput
): Promise<void> {
  await client.auditLog.create({
    data: {
      actorId: event.actorId,
      actorRole: event.actorRole,
      action: event.action,
      resourceType: event.resourceType,
      resourceId: event.resourceId,
      metadataJson: event.metadata,
      ipAddress: event.ipAddress ?? null,
    },
  });
}
