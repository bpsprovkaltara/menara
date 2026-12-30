/**
 * Modul: Infrastructure: map-prisma-error.ts
 * Tanggung jawab: Menerjemahkan error Prisma yang diketahui menjadi DomainError
 *   terketik di boundary repo, sehingga balapan (TOCTOU) pada constraint unik
 *   tidak bocor menjadi 500. Use-case pre-check tetap jalur utama; ini jaring kedua.
 */

import { Prisma } from "@/generated/prisma/client";
import {
  ConflictError,
  NotFoundError,
  ValidationError,
  type DomainError,
} from "@/core/errors/domain-error";

/**
 * Terjemahkan error Prisma yang diketahui ke DomainError.
 * - `P2002` (unique constraint) → `ConflictError`
 * - `P2025` (record not found)  → `NotFoundError`
 * - `P2003` (foreign key)       → `ValidationError` (pesan generik, tanpa meta)
 * Mengembalikan `undefined` bila error bukan kasus yang dipetakan.
 */
export function toPrismaDomainError(error: unknown): DomainError | undefined {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError)) {
    return undefined;
  }

  switch (error.code) {
    case "P2002": {
      const target = (error.meta as { target?: string[] | string } | undefined)
        ?.target;
      const fields = Array.isArray(target) ? target.join(", ") : target;
      return new ConflictError(
        fields
          ? `Nilai duplikat pada field unik: ${fields}`
          : "Data melanggar constraint unik",
        { prismaCode: error.code, target }
      );
    }
    case "P2025":
      return new NotFoundError("Resource tidak ditemukan", {
        prismaCode: error.code,
      });
    case "P2003":
      // Deliberately generic: Prisma's meta names the column and constraint,
      // which must not reach the HTTP response.
      return new ValidationError("Data merujuk ke referensi yang tidak valid", {
        prismaCode: error.code,
      });
    default:
      return undefined;
  }
}

/**
 * Kegagalan serialisasi (40001) atau deadlock (40P01): aman diulang dari awal.
 * Bentuknya tergantung sumbernya: P2034 dari operasi model, P2010 dari SQL
 * mentah, dan DriverAdapterError tanpa kode Prisma saat COMMIT.
 */
export function adalahKonflikTransaksi(error: unknown): boolean {
  type Penyebab = { cause?: { originalCode?: string } };
  const e = error as
    | (Penyebab & { code?: string; meta?: { driverAdapterError?: Penyebab } })
    | null
    | undefined;
  const sqlState =
    e?.meta?.driverAdapterError?.cause?.originalCode ?? e?.cause?.originalCode;
  return e?.code === "P2034" || sqlState === "40001" || sqlState === "40P01";
}

/**
 * Bungkus operasi tulis Prisma; terjemahkan error yang diketahui ke DomainError,
 * sisanya di-rethrow apa adanya.
 */
export async function withPrismaErrorMapping<T>(
  operation: () => Promise<T>
): Promise<T> {
  try {
    return await operation();
  } catch (error) {
    const mapped = toPrismaDomainError(error);
    if (mapped) throw mapped;
    throw error;
  }
}
