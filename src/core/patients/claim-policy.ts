import { ConflictError, ValidationError } from "@/core/errors";

export const CLAIM_CODE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
export const CLAIM_CODE_LENGTH = 8;
export const CLAIM_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export type ClaimState = "UNCLAIMED" | "CLAIM_CODE_ACTIVE" | "CLAIMED";

export interface ClaimablePatientState {
  userId: string | null;
  claimCodeHash: string | null;
  claimCodeExpiresAt: Date | null;
}

export function getClaimState(
  patient: ClaimablePatientState,
  now: Date
): ClaimState {
  if (patient.userId !== null) {
    return "CLAIMED";
  }

  if (
    patient.claimCodeHash &&
    patient.claimCodeExpiresAt &&
    patient.claimCodeExpiresAt.getTime() > now.getTime()
  ) {
    return "CLAIM_CODE_ACTIVE";
  }

  return "UNCLAIMED";
}

export function computeClaimCodeExpiry(now: Date): Date {
  return new Date(now.getTime() + CLAIM_CODE_TTL_MS);
}

export function normalizeClaimCode(raw: string): string {
  return raw.replace(/[\s-]+/g, "").toUpperCase();
}

export function isValidClaimCode(raw: string): boolean {
  return /^[A-Z0-9]{8}$/.test(normalizeClaimCode(raw));
}

export function assertCanIssueClaimCode(
  patient: Pick<ClaimablePatientState, "userId">
): void {
  if (patient.userId !== null) {
    throw new ConflictError("Patient profile is already linked to an account");
  }
}

export function assertPatientClaimable(
  patient: ClaimablePatientState,
  now: Date
): void {
  if (patient.userId !== null) {
    throw new ConflictError("Patient profile is already linked to an account");
  }

  if (!patient.claimCodeHash || !patient.claimCodeExpiresAt) {
    throw new ValidationError("No active claim code exists for this patient profile");
  }

  if (patient.claimCodeExpiresAt.getTime() <= now.getTime()) {
    throw new ValidationError("Claim code has expired; ask a BHW to issue a new code");
  }
}
