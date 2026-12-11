import { z } from "zod";

export const listAdminUsersQuerySchema = z.object({
  role: z.enum(["CITIZEN", "BHW", "PROFESSIONAL", "ADMIN"]).optional(),
  status: z.enum(["ACTIVE", "DEACTIVATED"]).optional(),
  q: z.string().trim().max(120).optional(),
});

export const createAdminUserSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(180),
  password: z.string().min(8).max(128),
  fullName: z.string().trim().min(2).max(120),
  role: z.enum(["CITIZEN", "BHW", "PROFESSIONAL", "ADMIN"]),
  status: z.enum(["ACTIVE", "DEACTIVATED"]).optional().default("ACTIVE"),
});

export const updateAdminUserSchema = z
  .object({
    fullName: z.string().trim().min(2).max(120).optional(),
    role: z.enum(["CITIZEN", "BHW", "PROFESSIONAL", "ADMIN"]).optional(),
    status: z.enum(["ACTIVE", "DEACTIVATED"]).optional(),
    password: z.string().min(8).max(128).optional(),
  })
  .refine((v) => Object.values(v).some((val) => val !== undefined), {
    message: "At least one user field is required",
  });

export const listAuditLogsQuerySchema = z.object({
  actorId: z.string().uuid().optional(),
  action: z.string().trim().max(80).optional(),
  resourceType: z.string().trim().max(80).optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});

export type ListAdminUsersQuery = z.infer<typeof listAdminUsersQuerySchema>;
export type CreateAdminUserInput = z.infer<typeof createAdminUserSchema>;
export type UpdateAdminUserInput = z.infer<typeof updateAdminUserSchema>;
export type ListAuditLogsQuery = z.infer<typeof listAuditLogsQuerySchema>;
