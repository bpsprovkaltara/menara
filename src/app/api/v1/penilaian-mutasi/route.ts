import { NextRequest, NextResponse } from "next/server";
import { requireRole, requireWrite } from "@/shared/lib/authz";
import { prisma } from "@/infrastructure/database/prisma/client";
import { PrismaPenilaianMutasiRepository } from "@/infrastructure/database/repositories/PrismaPenilaianMutasiRepository";
import { ListPenilaianMutasi } from "@/core/use-cases/mutasi/ListPenilaianMutasi";
import { HitungSkorMutasi } from "@/core/use-cases/mutasi/HitungSkorMutasi";
import { AdminRole } from "@/generated/prisma/client";
import {
  listPenilaianMutasiSchema,
  hitungSkorMutasiSchema,
} from "@/shared/validations/penilaian-mutasi.validation";

export async function GET(req: NextRequest) {
  const s = await requireRole([AdminRole.SUPER_ADMIN, AdminRole.HR_ADMIN, AdminRole.HR_VIEWER]);
  if (s instanceof NextResponse) return s;

  const parsed = listPenilaianMutasiSchema.safeParse(
    Object.fromEntries(req.nextUrl.searchParams)
  );
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.issues },
      { status: 400 }
    );
  }

  const repo = new PrismaPenilaianMutasiRepository();
  const { data, total } = await new ListPenilaianMutasi(repo).execute(
    parsed.data
  );

  return NextResponse.json({
    success: true,
    data: data.map((p) => p.toJSON()),
    total,
  });
}

/** Hitung & simpan skor kelayakan mutasi satu pegawai untuk satu periode. */
export async function POST(req: NextRequest) {
  const s = await requireWrite();
  if (s instanceof NextResponse) return s;

  const body = await req.json().catch(() => null);
  const parsed = hitungSkorMutasiSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.issues },
      { status: 400 }
    );
  }

  const useCase = new HitungSkorMutasi(
    prisma,
    new PrismaPenilaianMutasiRepository()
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
          masaKerjaBulan: hasil.masaKerjaBulan,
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
