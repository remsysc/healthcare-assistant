import { z } from "zod";
import { isValidClaimCode, normalizeClaimCode } from "@/core/patients/claim-policy";
import { isValidPatientCode } from "@/core/patients/patient-code";

export const PATIENT_CONTACT_FIELDS = [
  "phone",
  "address",
  "emergencyContactName",
  "emergencyContactPhone",
] as const;

export const PATIENT_CLINICAL_FIELDS = [
  "fullName",
  "birthDate",
  "sex",
  "bloodType",
  "allergies",
  "chronicConditions",
] as const;

const optionalTrimmedString = (maxLength: number) =>
  z
    .string()
    .trim()
    .max(maxLength)
    .optional()
    .transform((value) => (value === "" ? undefined : value));

const nullableOptionalTrimmedString = (maxLength: number) =>
  z
    .union([z.string().trim().max(maxLength), z.null()])
    .optional()
    .transform((value) => {
      if (value === undefined) {
        return undefined;
      }
      if (value === null || value === "") {
        return null;
      }
      return value;
    });

const pastBirthDateSchema = z.coerce
  .date()
  .refine((date) => !Number.isNaN(date.getTime()) && date.getTime() <= Date.now(), {
    message: "Birth date must be a valid past date",
  });

const stringListSchema = z
  .array(z.string().trim().min(1).max(80))
  .max(20);

export const createWalkInPatientSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  birthDate: pastBirthDateSchema,
  sex: z.enum(["MALE", "FEMALE", "OTHER"]),
  phone: optionalTrimmedString(30),
  address: optionalTrimmedString(250),
  bloodType: optionalTrimmedString(10),
  allergies: stringListSchema.optional().default([]),
  chronicConditions: stringListSchema.optional().default([]),
  emergencyContactName: optionalTrimmedString(120),
  emergencyContactPhone: optionalTrimmedString(30),
});

export const updatePatientSchema = z
  .object({
    fullName: z.string().trim().min(2).max(120).optional(),
    birthDate: pastBirthDateSchema.optional(),
    sex: z.enum(["MALE", "FEMALE", "OTHER"]).optional(),
    phone: nullableOptionalTrimmedString(30),
    address: nullableOptionalTrimmedString(250),
    bloodType: nullableOptionalTrimmedString(10),
    allergies: stringListSchema.optional(),
    chronicConditions: stringListSchema.optional(),
    emergencyContactName: nullableOptionalTrimmedString(120),
    emergencyContactPhone: nullableOptionalTrimmedString(30),
  })
  .refine((val) => Object.values(val).some((v) => v !== undefined), {
    message: "At least one updatable field is required",
  });

export const claimPatientSchema = z.object({
  patientCode: z
    .string()
    .trim()
    .toUpperCase()
    .refine(isValidPatientCode, {
      message: "Patient code must match BHC-YYYY-NNNN",
    }),
  claimCode: z
    .string()
    .trim()
    .transform(normalizeClaimCode)
    .refine(isValidClaimCode, {
      message: "Claim code must be an 8-character alphanumeric code",
    }),
});

export const searchPatientsQuerySchema = z.object({
  q: z.string().trim().min(1, "Search query is required").max(120),
});

export type CreateWalkInPatientInput = z.infer<typeof createWalkInPatientSchema>;
export type UpdatePatientInput = z.infer<typeof updatePatientSchema>;
export type ClaimPatientInput = z.infer<typeof claimPatientSchema>;
export type SearchPatientsQuery = z.infer<typeof searchPatientsQuerySchema>;
