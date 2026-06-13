import type { DomainError } from "@/core/errors/domain-error";
import type { Result } from "@/shared-kernel/result";

export function unwrap<T>(result: Result<T, DomainError>): T {
  if (!result.ok) throw result.error;
  return result.value;
}
