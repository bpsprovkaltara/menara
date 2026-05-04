import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/infrastructure/auth";
import { PrismaRiwayatJabatanRepository } from "@/infrastructure/database/repositories/PrismaRiwayatJabatanRepository";
import { ListRiwayatJabatan } from "@/core/use-cases/riwayat-jabatan/ListRiwayatJabatan";
import { CreateRiwayatJabatan } from "@/core/use-cases/riwayat-jabatan/CreateRiwayatJabatan";
import {
  listRiwayatJabatanSchema,
  createRiwayatJabatanSchema,
} from "@/shared/validations/riwayat-jabatan.validation";
import { AdminRole } from "@/generated/prisma/client";

export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = req.nextUrl;
  const parsed = listRiwayatJabatanSchema.safeParse(Object.fromEntries(searchParams));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.issues },
      { status: 400 }
    );
  }

  const repo = new PrismaRiwayatJabatanRepository();
  const useCase = new ListRiwayatJabatan(repo);
  const { data, total } = await useCase.execute(parsed.data);

  return NextResponse.json({
    success: true,
    data: data.map((r) => r.toJSON()),
    total,
  });
}

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (session.user.role === AdminRole.HR_VIEWER) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json().catch(() => null);
  const parsed = createRiwayatJabatanSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.issues },
      { status: 400 }
    );
  }

  const repo = new PrismaRiwayatJabatanRepository();
  const useCase = new CreateRiwayatJabatan(repo);

  try {
    const riwayat = await useCase.execute(parsed.data);
    return NextResponse.json(
      { success: true, data: riwayat.toJSON() },
      { status: 201 }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 422 });
  }
}
