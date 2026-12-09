import { db } from "@/lib/db";
import { hashPassword } from "@/modules/auth/password";
import { createSession, SESSION_COOKIE_NAME } from "@/modules/auth/session";

export const cookieJar = new Map<string, string>();

const passwordHashCache = new Map<string, Promise<string>>();

export function clearSession(): void {
  cookieJar.clear();
}

export function setSessionCookie(rawToken: string): void {
  cookieJar.set(SESSION_COOKIE_NAME, rawToken);
}

export async function actAs(userId: string): Promise<string> {
  clearSession();
  const session = await createSession(db, userId);
  setSessionCookie(session.rawToken);
  return session.rawToken;
}

export function getFixturePasswordHash(
  password = "HealthCare123!"
): Promise<string> {
  const existing = passwordHashCache.get(password);
  if (existing) {
    return existing;
  }
  const created = hashPassword(password);
  passwordHashCache.set(password, created);
  return created;
}

export async function resetDatabase(): Promise<void> {
  clearSession();
  await db.$executeRawUnsafe(
    'TRUNCATE TABLE "AuditLog", "HealthAdvisory", "ClinicStockItem", "EducationalResource", "PushSubscription", "Notification", "MedicationDoseLog", "PrescriptionItem", "Prescription", "Referral", "Consultation", "Appointment", "AvailabilitySlot", "PatientProfile", "Session", "User" RESTART IDENTITY CASCADE'
  );
}
