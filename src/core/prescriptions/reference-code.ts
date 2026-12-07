const REFERENCE_CODE_PATTERN = /^RX-(\d{4})-(\d{6})$/;

export function formatPrescriptionReferenceCode(
  year: number,
  sequence: number
): string {
  const padded = String(sequence).padStart(6, "0");
  return `RX-${year}-${padded}`;
}

export function normalizePrescriptionReferenceCode(raw: string): string {
  return raw.trim().toUpperCase();
}

export function isValidPrescriptionReferenceCode(raw: string): boolean {
  return REFERENCE_CODE_PATTERN.test(normalizePrescriptionReferenceCode(raw));
}
