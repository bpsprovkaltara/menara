import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/infrastructure/auth";
import { PrismaFormasiJabatanRepository } from "@/infrastructure/database/repositories/PrismaFormasiJabatanRepository";
import { ListFormasiJabatan } from "@/core/use-cases/formasi-jabatan/ListFormasiJabatan";
import { CreateFormasiJabatan } from "@/core/use-cases/formasi-jabatan/CreateFormasiJabatan";
import {
  listFormasiJabatanSchema,
  createFormasiJabatanSchema,
} from "@/shared/validations/formasi-jabatan.validation";
import { AdminRole } from "@/generated/prisma/client";

export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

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
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (session.user.role === AdminRole.HR_VIEWER) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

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
