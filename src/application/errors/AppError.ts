/**
 * Modul: Error: AppError.ts
 * Tanggung jawab: Re-export error domain core sebagai AppError application layer.
 */

export {
  DomainError as AppError,
  type DomainErrorCode as AppErrorCode,
} from "@/core/errors/domain-error";
