import { NextRequest } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/infrastructure/database/prisma/client";
import { PrismaPegawaiSyncStore } from "@/infrastructure/database/repositories/PrismaPegawaiSyncStore";
import { requireWrite } from "@/shared/lib/authz";
import { ValidationError } from "@/application/errors/ValidationError";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { ok } from "@/interface-adapters/http/api-response";
import { validateWorkbookSignature } from "./_shared";
import {
  PegawaiSyncValidationError,
  syncPegawaiFromWorkbook,
} from "@/core/use-cases/pegawai/SyncPegawaiFromExcel";

export const runtime = "nodejs";

const MAX_FILE_SIZE = 8 * 1024 * 1024;
const ALLOWED_EXTENSIONS = [".xls", ".xlsx"];

function isUploadFile(value: FormDataEntryValue | null): value is File {
  return value instanceof File && typeof value.arrayBuffer === "function";
}

function validateFile(file: File): string | null {
  const lowerName = file.name.toLowerCase();
  const hasAllowedExtension = ALLOWED_EXTENSIONS.some((extension) =>
    lowerName.endsWith(extension)
  );

  if (!hasAllowedExtension) {
    return "File harus berformat .xls atau .xlsx.";
  }

  if (file.size <= 0) {
    return "File kosong.";
  }

  if (file.size > MAX_FILE_SIZE) {
    return "Ukuran file maksimal 8 MB.";
  }

  return null;
}

/** POST — Sinkronisasi pegawai dari file Excel. */
export async function POST(req: NextRequest) {
  return withErrorMapping(async () => {
    const session = await requireWrite();

    const formData = await req.formData().catch(() => null);
    const file = formData?.get("file") ?? null;
    if (!isUploadFile(file)) {
      throw new ValidationError("File Excel wajib diunggah.");
    }

    const validationError = validateFile(file);
    if (validationError) {
      throw new ValidationError(validationError);
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    validateWorkbookSignature(buffer);
    try {
      // Pengecualian sadar: bulk import Excel lewat use-case fungsional
      // `syncPegawaiFromWorkbook` (transaksi multi-tabel), bukan repo CRUD.
      const result = await syncPegawaiFromWorkbook(new PrismaPegawaiSyncStore(prisma), buffer, session.user.id);
      revalidatePath("/pegawai");
      revalidatePath("/pegawai/status-data");
      return ok(result);
    } catch (error) {
      if (error instanceof PegawaiSyncValidationError) {
        throw new ValidationError("Validasi file gagal.", error.issues);
      }
      throw error;
    }
  });
}
