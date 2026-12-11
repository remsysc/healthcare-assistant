import type { Prisma } from "@prisma/client";
import type { AdherenceSummary } from "@/core/medications/schedule-calc";

export const PUBLIC_PATIENT_SELECT = {
  id: true,
  userId: true,
  patientCode: true,
  fullName: true,
  birthDate: true,
  sex: true,
  phone: true,
  address: true,
  bloodType: true,
  allergies: true,
  chronicConditions: true,
  emergencyContactName: true,
  emergencyContactPhone: true,
  claimCodeExpiresAt: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.PatientProfileSelect;

export type PublicPatientProfile = Prisma.PatientProfileGetPayload<{
  select: typeof PUBLIC_PATIENT_SELECT;
}>;

export const PATIENT_DETAIL_CONSULTATION_SELECT = {
  id: true,
  appointmentId: true,
  bpSystolic: true,
  bpDiastolic: true,
  tempC: true,
  heartRate: true,
  weightKg: true,
  heightCm: true,
  chiefComplaint: true,
  diagnosis: true,
  clinicalNotes: true,
  createdAt: true,
  professional: {
    select: {
      id: true,
      fullName: true,
    },
  },
} satisfies Prisma.ConsultationSelect;

export const PATIENT_DETAIL_PRESCRIPTION_SELECT = {
  id: true,
  referenceCode: true,
  status: true,
  issuedAt: true,
  expiresAt: true,
  notes: true,
  professional: {
    select: {
      id: true,
      fullName: true,
    },
  },
  items: {
    select: {
      id: true,
      medicationName: true,
      dosage: true,
      frequency: true,
      scheduleTimes: true,
      startDate: true,
      endDate: true,
      instructions: true,
      reminderEnabled: true,
    },
  },
} satisfies Prisma.PrescriptionSelect;

export const PATIENT_DETAIL_REFERRAL_SELECT = {
  id: true,
  reason: true,
  targetFacility: true,
  status: true,
  createdAt: true,
  updatedAt: true,
  createdBy: {
    select: {
      id: true,
      fullName: true,
    },
  },
} satisfies Prisma.ReferralSelect;

export type PatientConsultationSummary = Prisma.ConsultationGetPayload<{
  select: typeof PATIENT_DETAIL_CONSULTATION_SELECT;
}>;

export type PatientPrescriptionSummary = Prisma.PrescriptionGetPayload<{
  select: typeof PATIENT_DETAIL_PRESCRIPTION_SELECT;
}>;

export type PatientReferralSummary = Prisma.ReferralGetPayload<{
  select: typeof PATIENT_DETAIL_REFERRAL_SELECT;
}>;

export interface PatientDetailResult {
  patient: PublicPatientProfile;
  consultations: PatientConsultationSummary[];
  prescriptions: PatientPrescriptionSummary[];
  referrals: PatientReferralSummary[];
  adherence?: {
    adherence7d: AdherenceSummary;
    adherence30d: AdherenceSummary;
  };
}

export interface WalkInRegistrationResult {
  patient: PublicPatientProfile;
  claimCode: string;
  claimCodeExpiresAt: Date;
}

export interface ClaimCodeIssueResult {
  patientId: string;
  patientCode: string;
  claimCode: string;
  claimCodeExpiresAt: Date;
}

export interface PatientRequestMeta {
  ipAddress: string | null;
}
