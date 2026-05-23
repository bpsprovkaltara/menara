import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/infrastructure/auth";
import { PrismaPenugasanJabatanRepository } from "@/infrastructure/database/repositories/PrismaPenugasanJabatanRepository";
import { ListPenugasanJabatan } from "@/core/use-cases/penugasan-jabatan/ListPenugasanJabatan";
import { CreatePenugasanJabatan } from "@/core/use-cases/penugasan-jabatan/CreatePenugasanJabatan";
import {
  listPenugasanJabatanSchema,
  createPenugasanJabatanSchema,
} from "@/shared/validations/penugasan-jabatan.validation";
import { AdminRole } from "@/generated/prisma/client";

export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = req.nextUrl;
  const parsed = listPenugasanJabatanSchema.safeParse(
    Object.fromEntries(searchParams)
  );
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.issues },
      { status: 400 }
    );
  }

  const repo = new PrismaPenugasanJabatanRepository();
  const useCase = new ListPenugasanJabatan(repo);
  const { data, total } = await useCase.execute(parsed.data);

  return NextResponse.json({
    success: true,
    data: data.map((p) => p.toJSON()),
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
  const parsed = createPenugasanJabatanSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.issues },
      { status: 400 }
    );
  }

  const repo = new PrismaPenugasanJabatanRepository();
  const useCase = new CreatePenugasanJabatan(repo);

  try {
    const penugasan = await useCase.execute(parsed.data);
    return NextResponse.json(
      { success: true, data: penugasan.toJSON() },
      { status: 201 }
    );
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 422 });
  }
}
