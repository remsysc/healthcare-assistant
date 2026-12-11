import type { AdvisoryCategory, StockStatus } from "@/core/clinic-board/registry";

export const STOCK_STATUS_STYLES: Record<
  StockStatus,
  { badgeClass: string; dotClass: string }
> = {
  AVAILABLE: {
    badgeClass: "bg-tertiary-fixed text-on-tertiary-fixed",
    dotClass: "bg-tertiary",
  },
  LIMITED: {
    badgeClass: "bg-secondary-fixed text-on-secondary-fixed",
    dotClass: "bg-secondary",
  },
  RESTOCKING: {
    badgeClass:
      "border border-outline-variant/60 bg-surface-container-low text-on-surface-variant",
    dotClass: "bg-outline",
  },
  OUT_OF_STOCK: {
    badgeClass: "bg-error-container text-on-error-container",
    dotClass: "bg-error",
  },
};

export const ADVISORY_CATEGORY_STYLES: Record<
  AdvisoryCategory,
  { badgeClass: string }
> = {
  IMMUNIZATION: {
    badgeClass: "bg-secondary-fixed text-on-secondary-fixed",
  },
  MATERNAL_CHILD: {
    badgeClass: "bg-tertiary-fixed text-on-tertiary-fixed",
  },
  CLINIC_SCHEDULE: {
    badgeClass: "bg-primary-fixed text-on-primary-fixed",
  },
  PUBLIC_HEALTH: {
    badgeClass:
      "border border-outline-variant/60 bg-surface-container-low text-on-surface-variant",
  },
};
