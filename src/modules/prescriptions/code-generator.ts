import type { Prisma } from "@prisma/client";
import { formatPrescriptionReferenceCode } from "@/core/prescriptions/reference-code";

export async function generateNextPrescriptionReferenceCode(
  tx: Prisma.TransactionClient,
  now: Date
): Promise<string> {
  const year = now.getUTCFullYear();
  const prefix = `RX-${year}-`;
  const latest = await tx.prescription.findFirst({
    where: { referenceCode: { startsWith: prefix } },
    orderBy: { referenceCode: "desc" },
    select: { referenceCode: true },
  });

  if (!latest) {
    return formatPrescriptionReferenceCode(year, 1);
  }

  const suffix = Number(latest.referenceCode.slice(prefix.length));
  const nextSequence = Number.isInteger(suffix) && suffix >= 1 ? suffix + 1 : 1;
  return formatPrescriptionReferenceCode(year, nextSequence);
}
