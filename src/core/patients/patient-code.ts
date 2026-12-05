import { ValidationError } from "@/core/errors";

const PATIENT_CODE_REGEX = /^BHC-\d{4}-\d{4,}$/;

export function formatPatientCode(year: number, sequence: number): string {
  if (!Number.isInteger(year) || year < 2000 || year > 9999) {
    throw new ValidationError("Patient code year must be a 4-digit year");
  }
  if (!Number.isInteger(sequence) || sequence < 1) {
    throw new ValidationError("Patient code sequence must be a positive integer");
  }

  const paddedSequence = String(sequence).padStart(4, "0");
  return `BHC-${year}-${paddedSequence}`;
}

export function isValidPatientCode(value: string): boolean {
  return PATIENT_CODE_REGEX.test(value);
}
