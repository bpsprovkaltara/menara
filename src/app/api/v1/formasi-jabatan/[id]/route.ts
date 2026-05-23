import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/infrastructure/auth";
import { PrismaFormasiJabatanRepository } from "@/infrastructure/database/repositories/PrismaFormasiJabatanRepository";
import { GetFormasiJabatan } from "@/core/use-cases/formasi-jabatan/GetFormasiJabatan";
import { UpdateFormasiJabatan } from "@/core/use-cases/formasi-jabatan/UpdateFormasiJabatan";
import { DeleteFormasiJabatan } from "@/core/use-cases/formasi-jabatan/DeleteFormasiJabatan";
import { updateFormasiJabatanSchema } from "@/shared/validations/formasi-jabatan.validation";
import { AdminRole } from "@/generated/prisma/client";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const repo = new PrismaFormasiJabatanRepository();
  const useCase = new GetFormasiJabatan(repo);

  try {
    const formasi = await useCase.execute(id);
    return NextResponse.json({ success: true, data: formasi.toJSON() });
  } catch {
    return NextResponse.json(
      { error: "Formasi jabatan tidak ditemukan" },
      { status: 404 }
    );
  }
}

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
  const parsed = updateFormasiJabatanSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.issues },
      { status: 400 }
    );
  }

  const repo = new PrismaFormasiJabatanRepository();
  const useCase = new UpdateFormasiJabatan(repo);

  try {
    const formasi = await useCase.execute(id, parsed.data);
    return NextResponse.json({ success: true, data: formasi.toJSON() });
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
  const repo = new PrismaFormasiJabatanRepository();
  const useCase = new DeleteFormasiJabatan(repo);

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
