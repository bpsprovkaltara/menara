import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/infrastructure/auth";
import { PrismaSkpTahunanRepository } from "@/infrastructure/database/repositories/PrismaSkpTahunanRepository";
import { PrismaPegawaiRepository } from "@/infrastructure/database/repositories/PrismaPegawaiRepository";
import { ListSkpTahunan } from "@/core/use-cases/skp-tahunan/ListSkpTahunan";
import { SetSkpTahunan } from "@/core/use-cases/skp-tahunan/SetSkpTahunan";
import {
  listSkpTahunanSchema,
  setSkpTahunanSchema,
} from "@/shared/validations/skp-tahunan.validation";
import { AdminRole } from "@/generated/prisma/client";

export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = req.nextUrl;
  const parsed = listSkpTahunanSchema.safeParse(
    Object.fromEntries(searchParams)
  );
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.issues },
      { status: 400 }
    );
  }

  const repo = new PrismaSkpTahunanRepository();
  const useCase = new ListSkpTahunan(repo);
  const { data, total } = await useCase.execute(parsed.data);

  return NextResponse.json({
    success: true,
    data: data.map((s) => s.toJSON()),
    total,
  });
}

/** Upsert: menetapkan predikat SKP satu pegawai untuk satu tahun. */
export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (session.user.role === AdminRole.HR_VIEWER) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json().catch(() => null);
  const parsed = setSkpTahunanSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.issues },
      { status: 400 }
    );
  }

  const useCase = new SetSkpTahunan(
    new PrismaSkpTahunanRepository(),
    new PrismaPegawaiRepository()
  );

  try {
    const skp = await useCase.execute(parsed.data);
    return NextResponse.json(
      { success: true, data: skp.toJSON() },
      { status: 201 }
    );
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Internal server error";
    const status = message.includes("tidak ditemukan") ? 404 : 422;
    return NextResponse.json({ error: message }, { status });
  }
}
