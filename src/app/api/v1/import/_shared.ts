import { createHash } from "node:crypto";
import { ValidationError } from "@/application/errors/ValidationError";

export const MAX_IMPORT_FILE_SIZE = 20 * 1024 * 1024;
export const IMPORT_EXTENSIONS = [".xls", ".xlsx"];

export interface ImportFilePayload {
  fileName: string;
  buffer: Buffer;
  sha256: string;
}

export interface ImportFileOptions {
  maxFileSize?: number;
}

export function maskSensitiveImportValue(value: unknown): unknown {
  if (typeof value === "string") {
    return value.replace(/\d{18}/g, (nip) => `${"*".repeat(14)}${nip.slice(-4)}`);
  }
  if (Array.isArray(value)) return value.map(maskSensitiveImportValue);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [
        key,
        maskSensitiveImportValue(item),
      ])
    );
  }
  return value;
}

function isUploadFile(value: FormDataEntryValue | null): value is File {
  return value instanceof File && typeof value.arrayBuffer === "function";
}

function validateFile(file: File, options: ImportFileOptions = {}): void {
  const lowerName = file.name.toLowerCase();
  const validExtension = IMPORT_EXTENSIONS.some((extension) =>
    lowerName.endsWith(extension)
  );
  if (!validExtension) {
    throw new ValidationError("File harus berformat .xls atau .xlsx.");
  }
  if (file.size <= 0) {
    throw new ValidationError("File kosong.");
  }
  const maxFileSize = options.maxFileSize ?? MAX_IMPORT_FILE_SIZE;
  if (file.size > maxFileSize) {
    throw new ValidationError(
      `Ukuran file maksimal ${Math.floor(maxFileSize / 1024 / 1024)} MB.`
    );
  }
}

export async function readImportFileFromFormData(
  formData: FormData | null,
  options: ImportFileOptions = {}
): Promise<ImportFilePayload> {
  const file = formData?.get("file") ?? null;
  if (!isUploadFile(file)) {
    throw new ValidationError("File Excel wajib diunggah.");
  }

  validateFile(file, options);
  const buffer = Buffer.from(await file.arrayBuffer());
  return {
    fileName: file.name,
    buffer,
    sha256: createHash("sha256").update(buffer).digest("hex"),
  };
}

export async function readImportFile(
  req: Request,
  options: ImportFileOptions = {}
): Promise<ImportFilePayload> {
  const formData = await req.formData().catch(() => null);
  return readImportFileFromFormData(formData, options);
}
