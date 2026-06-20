/**
 * Modul: Core errors: domain-error.ts
 * Tanggung jawab: Hierarki error domain terketik. Layer core — tidak boleh
 *   bergantung pada framework. Setiap subclass membawa `.code` stabil yang
 *   dipetakan ke status HTTP oleh interface-adapters.
 */

export type DomainErrorCode =
  | "VALIDATION_ERROR"
  | "AUTHENTICATION_ERROR"
  | "AUTHORIZATION_ERROR"
  | "NOT_FOUND"
  | "CONFLICT"
  | "APPLICATION_ERROR";

export class DomainError extends Error {
  readonly code: DomainErrorCode;
  readonly details?: unknown;

  constructor(code: DomainErrorCode, message: string, details?: unknown) {
    super(message);
    this.name = "DomainError";
    this.code = code;
    this.details = details;
  }
}

export class ValidationError extends DomainError {
  constructor(message = "Validation failed", details?: unknown) {
    super("VALIDATION_ERROR", message, details);
    this.name = "ValidationError";
  }
}

export class AuthenticationError extends DomainError {
  constructor(message = "Unauthorized", details?: unknown) {
    super("AUTHENTICATION_ERROR", message, details);
    this.name = "AuthenticationError";
  }
}

export class AuthorizationError extends DomainError {
  constructor(message = "Forbidden", details?: unknown) {
    super("AUTHORIZATION_ERROR", message, details);
    this.name = "AuthorizationError";
  }
}

export class NotFoundError extends DomainError {
  constructor(message = "Resource not found", details?: unknown) {
    super("NOT_FOUND", message, details);
    this.name = "NotFoundError";
  }
}

export class ConflictError extends DomainError {
  constructor(message = "Conflict", details?: unknown) {
    super("CONFLICT", message, details);
    this.name = "ConflictError";
  }
}
