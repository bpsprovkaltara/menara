import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/infrastructure/auth";
import { PrismaProfilPengembanganRepository } from "@/infrastructure/database/repositories/PrismaProfilPengembanganRepository";
import { PrismaPegawaiRepository } from "@/infrastructure/database/repositories/PrismaPegawaiRepository";
import { GetProfilPengembangan } from "@/core/use-cases/profil-pengembangan/GetProfilPengembangan";
import { SetProfilPengembangan } from "@/core/use-cases/profil-pengembangan/SetProfilPengembangan";
import {
  getProfilPengembanganSchema,
  setProfilPengembanganSchema,
} from "@/shared/validations/profil-pengembangan.validation";
import { AdminRole } from "@/generated/prisma/client";

export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const parsed = getProfilPengembanganSchema.safeParse(
    Object.fromEntries(req.nextUrl.searchParams)
  );
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.issues },
      { status: 400 }
    );
  }

  const repo = new PrismaProfilPengembanganRepository();
  const useCase = new GetProfilPengembangan(repo);
  const profil = await useCase.execute(parsed.data.pegawaiId);

  return NextResponse.json({
    success: true,
    data: profil ? profil.toJSON() : null,
  });
}

/** Upsert profil pengembangan satu pegawai. */
export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (session.user.role === AdminRole.HR_VIEWER) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json().catch(() => null);
  const parsed = setProfilPengembanganSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.issues },
      { status: 400 }
    );
  }

  const useCase = new SetProfilPengembangan(
    new PrismaProfilPengembanganRepository(),
    new PrismaPegawaiRepository()
  );

  try {
    const profil = await useCase.execute(parsed.data);
    return NextResponse.json(
      { success: true, data: profil.toJSON() },
      { status: 201 }
    );
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Internal server error";
    const status = message.includes("tidak ditemukan") ? 404 : 422;
    return NextResponse.json({ error: message }, { status });
  }
}
