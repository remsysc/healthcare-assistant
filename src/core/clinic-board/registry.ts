export type StockCategory = "MEDICINE" | "VACCINE";
export type StockStatus = "AVAILABLE" | "LIMITED" | "RESTOCKING" | "OUT_OF_STOCK";
export type AdvisoryCategory =
  | "IMMUNIZATION"
  | "MATERNAL_CHILD"
  | "CLINIC_SCHEDULE"
  | "PUBLIC_HEALTH";

export const STOCK_CATEGORIES: readonly StockCategory[] = ["MEDICINE", "VACCINE"];

export const STOCK_STATUSES: readonly StockStatus[] = [
  "AVAILABLE",
  "LIMITED",
  "RESTOCKING",
  "OUT_OF_STOCK",
];

export const ADVISORY_CATEGORIES: readonly AdvisoryCategory[] = [
  "IMMUNIZATION",
  "MATERNAL_CHILD",
  "CLINIC_SCHEDULE",
  "PUBLIC_HEALTH",
];

export const STOCK_CATEGORY_META: Record<
  StockCategory,
  { label: string; subtitle: string }
> = {
  MEDICINE: {
    label: "Free Maintenance Medicines",
    subtitle: "Dispensed with valid barangay or city prescription",
  },
  VACCINE: {
    label: "Vaccines & Immunization",
    subtitle: "Administered Wed & Fri, 8:00 AM-12:00 PM",
  },
};

export const STOCK_STATUS_META: Record<StockStatus, { label: string }> = {
  AVAILABLE: { label: "Available" },
  LIMITED: { label: "Limited Stock" },
  RESTOCKING: { label: "Restocking" },
  OUT_OF_STOCK: { label: "Out of Stock" },
};

export const ADVISORY_CATEGORY_META: Record<
  AdvisoryCategory,
  { label: string }
> = {
  IMMUNIZATION: { label: "Immunization" },
  MATERNAL_CHILD: { label: "Maternal & Child" },
  CLINIC_SCHEDULE: { label: "Clinic Schedule" },
  PUBLIC_HEALTH: { label: "Public Health" },
};

export function formatStockBadgeLabel(
  status: StockStatus,
  statusNote?: string | null
): string {
  const trimmed = statusNote?.trim();
  if (trimmed && trimmed.length > 0) {
    return trimmed;
  }
  return STOCK_STATUS_META[status].label;
}
