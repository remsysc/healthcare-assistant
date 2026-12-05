import { randomBytes } from "node:crypto";
import { Prisma } from "@prisma/client";
import {
  CLAIM_CODE_ALPHABET,
  CLAIM_CODE_LENGTH,
} from "@/core/patients/claim-policy";
import { formatPatientCode } from "@/core/patients/patient-code";

export function generateClaimCode(): string {
  const bytes = randomBytes(CLAIM_CODE_LENGTH);
  let code = "";
  for (let i = 0; i < CLAIM_CODE_LENGTH; i += 1) {
    const byte = bytes[i] ?? 0;
    code += CLAIM_CODE_ALPHABET[byte & 31];
  }
  return code;
}

export async function generateNextPatientCode(
  tx: Prisma.TransactionClient,
  now: Date
): Promise<string> {
  const year = now.getUTCFullYear();
  const prefix = `BHC-${year}-`;
  const latest = await tx.patientProfile.findFirst({
    where: { patientCode: { startsWith: prefix } },
    orderBy: { patientCode: "desc" },
    select: { patientCode: true },
  });

  if (!latest) {
    return formatPatientCode(year, 1);
  }

  const suffix = Number(latest.patientCode.slice(prefix.length));
  const nextSequence = Number.isInteger(suffix) && suffix >= 1 ? suffix + 1 : 1;
  return formatPatientCode(year, nextSequence);
}

export function isUniqueConstraintError(error: unknown, field: string): boolean {
  if (
    !(error instanceof Prisma.PrismaClientKnownRequestError) ||
    error.code !== "P2002"
  ) {
    return false;
  }

  const target = error.meta?.target;
  if (Array.isArray(target)) {
    return target.some((item) => String(item).includes(field));
  }
  if (typeof target === "string") {
    return target.includes(field);
  }
  return false;
}
