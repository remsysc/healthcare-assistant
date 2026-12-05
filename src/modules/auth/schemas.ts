import { z } from "zod";

const optionalTrimmedString = (maxLength: number) =>
  z
    .string()
    .trim()
    .max(maxLength)
    .optional()
    .transform((value) => (value === "" ? undefined : value));

const registerPatientProfileSchema = z.object({
  birthDate: z.coerce
    .date()
    .refine((date) => !Number.isNaN(date.getTime()) && date.getTime() <= Date.now(), {
      message: "Birth date must be a valid past date",
    }),
  sex: z.enum(["MALE", "FEMALE", "OTHER"]),
  phone: optionalTrimmedString(30),
  address: optionalTrimmedString(250),
  bloodType: optionalTrimmedString(10),
  allergies: z.array(z.string().trim().min(1).max(80)).max(20).optional(),
  chronicConditions: z.array(z.string().trim().min(1).max(80)).max(20).optional(),
  emergencyContactName: optionalTrimmedString(120),
  emergencyContactPhone: optionalTrimmedString(30),
});

export const registerInputSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(8).max(128),
  fullName: z.string().trim().min(2).max(120),
  patientProfile: registerPatientProfileSchema.optional(),
});

export const loginInputSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1).max(128),
});

export type RegisterInput = z.infer<typeof registerInputSchema>;
export type LoginInput = z.infer<typeof loginInputSchema>;
