import { NextRequest, NextResponse } from "next/server";
import { requireRole, requireWrite } from "@/shared/lib/authz";
import { PrismaFormasiJabatanRepository } from "@/infrastructure/database/repositories/PrismaFormasiJabatanRepository";
import { ListFormasiJabatan } from "@/core/use-cases/formasi-jabatan/ListFormasiJabatan";
import { CreateFormasiJabatan } from "@/core/use-cases/formasi-jabatan/CreateFormasiJabatan";
import { AdminRole } from "@/generated/prisma/client";
import {
  listFormasiJabatanSchema,
  createFormasiJabatanSchema,
} from "@/shared/validations/formasi-jabatan.validation";

export async function GET(req: NextRequest) {
  const s = await requireRole([AdminRole.SUPER_ADMIN, AdminRole.HR_ADMIN, AdminRole.HR_VIEWER]);
  if (s instanceof NextResponse) return s;

  const { searchParams } = req.nextUrl;
  const parsed = listFormasiJabatanSchema.safeParse(
    Object.fromEntries(searchParams)
  );
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.issues },
      { status: 400 }
    );
  }

  const repo = new PrismaFormasiJabatanRepository();
  const useCase = new ListFormasiJabatan(repo);
  const { data, total } = await useCase.execute(parsed.data);

  return NextResponse.json({
    success: true,
    data: data.map((f) => f.toJSON()),
    total,
  });
}

export async function POST(req: NextRequest) {
  const s = await requireWrite();
  if (s instanceof NextResponse) return s;

  const body = await req.json().catch(() => null);
  const parsed = createFormasiJabatanSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.issues },
      { status: 400 }
    );
  }

  const repo = new PrismaFormasiJabatanRepository();
  const useCase = new CreateFormasiJabatan(repo);

  try {
    const formasi = await useCase.execute(parsed.data);
    return NextResponse.json(
      { success: true, data: formasi.toJSON() },
      { status: 201 }
    );
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 422 });
  }
}
