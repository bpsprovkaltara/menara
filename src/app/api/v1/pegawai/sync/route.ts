import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/infrastructure/database/prisma/client";
import { requireWrite } from "@/shared/lib/authz";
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

export async function POST(req: NextRequest) {
  const session = await requireWrite();
  if (session instanceof NextResponse) return session;

  const formData = await req.formData().catch(() => null);
  const file = formData?.get("file") ?? null;
  if (!isUploadFile(file)) {
    return NextResponse.json({ error: "File Excel wajib diunggah." }, { status: 400 });
  }

  const validationError = validateFile(file);
  if (validationError) {
    return NextResponse.json({ error: validationError }, { status: 400 });
  }

  try {
    const buffer = Buffer.from(await file.arrayBuffer());
    const result = await syncPegawaiFromWorkbook(prisma, buffer);
    revalidatePath("/pegawai");

    return NextResponse.json({ success: true, data: result });
  } catch (error) {
    if (error instanceof PegawaiSyncValidationError) {
      return NextResponse.json(
        {
          error: "Validasi file gagal.",
          details: error.issues,
        },
        { status: 422 }
      );
    }

    const message =
      error instanceof Error ? error.message : "Sinkronisasi pegawai gagal.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
