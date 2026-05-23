import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/infrastructure/auth";
import { PrismaKebutuhanPegawaiRepository } from "@/infrastructure/database/repositories/PrismaKebutuhanPegawaiRepository";
import { PrismaFormasiJabatanRepository } from "@/infrastructure/database/repositories/PrismaFormasiJabatanRepository";
import { ListKebutuhanPegawai } from "@/core/use-cases/kebutuhan-pegawai/ListKebutuhanPegawai";
import { SetKebutuhanTahunan } from "@/core/use-cases/kebutuhan-pegawai/SetKebutuhanTahunan";
import {
  listKebutuhanPegawaiSchema,
  setKebutuhanPegawaiSchema,
} from "@/shared/validations/kebutuhan-pegawai.validation";
import { AdminRole } from "@/generated/prisma/client";

export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = req.nextUrl;
  const parsed = listKebutuhanPegawaiSchema.safeParse(
    Object.fromEntries(searchParams)
  );
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.issues },
      { status: 400 }
    );
  }

  const repo = new PrismaKebutuhanPegawaiRepository();
  const useCase = new ListKebutuhanPegawai(repo);
  const { data, total } = await useCase.execute(parsed.data);

  return NextResponse.json({
    success: true,
    data: data.map((k) => k.toJSON()),
    total,
  });
}

/**
 * Upsert: menetapkan Kebutuhan/Existing satu jabatan untuk satu tahun.
 * Memanggil ulang dengan `(formasiJabatanId, tahun)` yang sama menimpa angkanya.
 */
export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (session.user.role === AdminRole.HR_VIEWER) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json().catch(() => null);
  const parsed = setKebutuhanPegawaiSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.issues },
      { status: 400 }
    );
  }

  const useCase = new SetKebutuhanTahunan(
    new PrismaKebutuhanPegawaiRepository(),
    new PrismaFormasiJabatanRepository()
  );

  try {
    const kebutuhan = await useCase.execute(parsed.data);
    return NextResponse.json(
      { success: true, data: kebutuhan.toJSON() },
      { status: 201 }
    );
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Internal server error";
    const status = message.includes("tidak ditemukan") ? 404 : 422;
    return NextResponse.json({ error: message }, { status });
  }
}
