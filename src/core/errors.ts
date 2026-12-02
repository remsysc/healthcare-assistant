export type DomainErrorCode =
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "CONFLICT"
  | "INVALID_TRANSITION"
  | "VALIDATION_ERROR";

export class DomainError extends Error {
  readonly code: DomainErrorCode;
  readonly statusCode: number;
  readonly details?: unknown;

  constructor(
    code: DomainErrorCode,
    statusCode: number,
    message: string,
    details?: unknown
  ) {
    super(message);
    this.name = new.target.name;
    this.code = code;
    this.statusCode = statusCode;
    this.details = details;
  }
}

export class UnauthorizedError extends DomainError {
  constructor(message = "Authentication required") {
    super("UNAUTHORIZED", 401, message);
  }
}

export class ForbiddenError extends DomainError {
  constructor(message = "You do not have permission to perform this action") {
    super("FORBIDDEN", 403, message);
  }
}

export class NotFoundError extends DomainError {
  constructor(message = "Requested resource was not found") {
    super("NOT_FOUND", 404, message);
  }
}

export class ConflictError extends DomainError {
  constructor(message = "Resource conflict detected") {
    super("CONFLICT", 409, message);
  }
}

export class InvalidTransitionError extends DomainError {
  constructor(message: string) {
    super("INVALID_TRANSITION", 422, message);
  }
}

export class ValidationError extends DomainError {
  constructor(message = "Validation failed", details?: unknown) {
    super("VALIDATION_ERROR", 400, message, details);
  }
}
