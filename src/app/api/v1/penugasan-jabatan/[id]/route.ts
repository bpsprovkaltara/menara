import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/infrastructure/auth";
import { PrismaPenugasanJabatanRepository } from "@/infrastructure/database/repositories/PrismaPenugasanJabatanRepository";
import { DeletePenugasanJabatan } from "@/core/use-cases/penugasan-jabatan/DeletePenugasanJabatan";
import { UpdatePenugasanJabatan } from "@/core/use-cases/penugasan-jabatan/UpdatePenugasanJabatan";
import { updatePenugasanJabatanSchema } from "@/shared/validations/penugasan-jabatan.validation";
import { AdminRole } from "@/generated/prisma/client";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (session.user.role === AdminRole.HR_VIEWER) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  const body = await req.json().catch(() => null);
  const parsed = updatePenugasanJabatanSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.issues },
      { status: 400 }
    );
  }

  const repo = new PrismaPenugasanJabatanRepository();
  const useCase = new UpdatePenugasanJabatan(repo);

  try {
    const penugasan = await useCase.execute(id, parsed.data);
    return NextResponse.json({ success: true, data: penugasan.toJSON() });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Internal server error";
    const status = message.includes("tidak ditemukan") ? 404 : 422;
    return NextResponse.json({ error: message }, { status });
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (session.user.role === AdminRole.HR_VIEWER) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  const repo = new PrismaPenugasanJabatanRepository();
  const useCase = new DeletePenugasanJabatan(repo);

  try {
    await useCase.execute(id);
    return NextResponse.json({ success: true });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Internal server error";
    const status = message.includes("tidak ditemukan") ? 404 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
