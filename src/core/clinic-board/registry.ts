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

export const STOCK_STATUS_META: Record<
  StockStatus,
  { label: string; badgeClass: string; dotClass: string }
> = {
  AVAILABLE: {
    label: "Available",
    badgeClass: "bg-tertiary-fixed text-on-tertiary-fixed",
    dotClass: "bg-tertiary",
  },
  LIMITED: {
    label: "Limited Stock",
    badgeClass: "bg-secondary-fixed text-on-secondary-fixed",
    dotClass: "bg-secondary",
  },
  RESTOCKING: {
    label: "Restocking",
    badgeClass:
      "border border-outline-variant/60 bg-surface-container-low text-on-surface-variant",
    dotClass: "bg-outline",
  },
  OUT_OF_STOCK: {
    label: "Out of Stock",
    badgeClass: "bg-error-container text-on-error-container",
    dotClass: "bg-error",
  },
};

export const ADVISORY_CATEGORY_META: Record<
  AdvisoryCategory,
  { label: string; badgeClass: string }
> = {
  IMMUNIZATION: {
    label: "Immunization",
    badgeClass: "bg-secondary-fixed text-on-secondary-fixed",
  },
  MATERNAL_CHILD: {
    label: "Maternal & Child",
    badgeClass: "bg-tertiary-fixed text-on-tertiary-fixed",
  },
  CLINIC_SCHEDULE: {
    label: "Clinic Schedule",
    badgeClass: "bg-primary-fixed text-on-primary-fixed",
  },
  PUBLIC_HEALTH: {
    label: "Public Health",
    badgeClass:
      "border border-outline-variant/60 bg-surface-container-low text-on-surface-variant",
  },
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
