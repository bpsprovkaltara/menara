import { NextRequest, NextResponse } from "next/server";
import { requireRole, requireWrite } from "@/shared/lib/authz";
import { prisma } from "@/infrastructure/database/prisma/client";
import { PrismaPenilaianTugasBelajarRepository } from "@/infrastructure/database/repositories/PrismaPenilaianTugasBelajarRepository";
import { ListPenilaianTugasBelajar } from "@/core/use-cases/tugas-belajar/ListPenilaianTugasBelajar";
import { HitungSkorTugasBelajar } from "@/core/use-cases/tugas-belajar/HitungSkorTugasBelajar";
import { AdminRole } from "@/generated/prisma/client";
import {
  listPenilaianTugasBelajarSchema,
  hitungSkorTugasBelajarSchema,
} from "@/shared/validations/penilaian-tugas-belajar.validation";

export async function GET(req: NextRequest) {
  const s = await requireRole([AdminRole.SUPER_ADMIN, AdminRole.HR_ADMIN, AdminRole.HR_VIEWER]);
  if (s instanceof NextResponse) return s;

  const parsed = listPenilaianTugasBelajarSchema.safeParse(
    Object.fromEntries(req.nextUrl.searchParams)
  );
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.issues },
      { status: 400 }
    );
  }

  const repo = new PrismaPenilaianTugasBelajarRepository();
  const { data, total } = await new ListPenilaianTugasBelajar(repo).execute(
    parsed.data
  );

  return NextResponse.json({
    success: true,
    data: data.map((p) => p.toJSON()),
    total,
  });
}

/** Hitung & simpan skor kelayakan tugas belajar satu pegawai per periode. */
export async function POST(req: NextRequest) {
  const s = await requireWrite();
  if (s instanceof NextResponse) return s;

  const body = await req.json().catch(() => null);
  const parsed = hitungSkorTugasBelajarSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.issues },
      { status: 400 }
    );
  }

  const useCase = new HitungSkorTugasBelajar(
    prisma,
    new PrismaPenilaianTugasBelajarRepository()
  );

  try {
    const hasil = await useCase.execute(parsed.data);
    return NextResponse.json(
      {
        success: true,
        data: {
          penilaian: hasil.penilaian.toJSON(),
          komponen: hasil.komponen,
          total: hasil.total,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Internal server error";
    const status = message.includes("tidak ditemukan") ? 404 : 422;
    return NextResponse.json({ error: message }, { status });
  }
}
