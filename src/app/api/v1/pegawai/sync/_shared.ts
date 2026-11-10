import { z } from "zod";
import { ValidationError } from "@/application/errors/ValidationError";
import type { PegawaiSyncMode } from "@/core/use-cases/pegawai/SyncPegawaiFromExcel";
import { MAX_IMPORT_FILE_SIZE } from "@/app/api/v1/import/_shared";

export const MAX_PEGAWAI_SYNC_FILE_SIZE = MAX_IMPORT_FILE_SIZE;

const modeSchema = z.enum(["SAFE_MERGE", "FULL_SNAPSHOT"]);

export function parseSyncMode(value: FormDataEntryValue | null): PegawaiSyncMode {
  const parsed = modeSchema.safeParse(value ?? "SAFE_MERGE");
  if (!parsed.success) {
    throw new ValidationError("Mode sinkronisasi tidak valid.", parsed.error.issues);
  }
  return parsed.data;
}

export function validateWorkbookSignature(buffer: Buffer): void {
  const isXlsx = buffer[0] === 0x50 && buffer[1] === 0x4b;
  const isXls =
    buffer[0] === 0xd0 &&
    buffer[1] === 0xcf &&
    buffer[2] === 0x11 &&
    buffer[3] === 0xe0;
  if (!isXlsx && !isXls) {
    throw new ValidationError("Isi file bukan workbook Excel yang valid.");
  }
}

export function requiredDigest(value: FormDataEntryValue | null): string {
  if (typeof value !== "string" || !/^[a-f0-9]{64}$/.test(value)) {
    throw new ValidationError("Plan digest preview tidak valid.");
  }
  return value;
}
