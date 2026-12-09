import { Prisma } from "@prisma/client";
import { ConflictError } from "@/core/errors";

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

export async function withUniqueConstraintRetry<T>(
  options: {
    field: string;
    maxAttempts?: number;
    exhaustedMessage: string;
  },
  operation: () => Promise<T>
): Promise<T> {
  const maxAttempts = options.maxAttempts ?? 3;

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    try {
      return await operation();
    } catch (error) {
      if (!isUniqueConstraintError(error, options.field)) {
        throw error;
      }
      const isLastAttempt = attempt === maxAttempts - 1;
      if (isLastAttempt) {
        throw new ConflictError(options.exhaustedMessage);
      }
    }
  }

  throw new ConflictError(options.exhaustedMessage);
}
