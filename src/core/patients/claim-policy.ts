import { ConflictError, ValidationError } from "@/core/errors";

export interface ClaimablePatientState {
  userId: string | null;
  claimCodeHash: string | null;
  claimCodeExpiresAt: Date | null;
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
