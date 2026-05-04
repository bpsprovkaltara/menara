import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/infrastructure/auth";
import { PrismaRiwayatJabatanRepository } from "@/infrastructure/database/repositories/PrismaRiwayatJabatanRepository";
import { GetRiwayatJabatan } from "@/core/use-cases/riwayat-jabatan/GetRiwayatJabatan";
import { UpdateRiwayatJabatan } from "@/core/use-cases/riwayat-jabatan/UpdateRiwayatJabatan";
import { DeleteRiwayatJabatan } from "@/core/use-cases/riwayat-jabatan/DeleteRiwayatJabatan";
import { updateRiwayatJabatanSchema } from "@/shared/validations/riwayat-jabatan.validation";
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
  const repo = new PrismaRiwayatJabatanRepository();
  const useCase = new GetRiwayatJabatan(repo);

  try {
    const riwayat = await useCase.execute(id);
    return NextResponse.json({ success: true, data: riwayat.toJSON() });
  } catch {
    return NextResponse.json(
      { error: "Riwayat jabatan tidak ditemukan" },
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
  const parsed = updateRiwayatJabatanSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.issues },
      { status: 400 }
    );
  }

  const repo = new PrismaRiwayatJabatanRepository();
  const useCase = new UpdateRiwayatJabatan(repo);

  try {
    const riwayat = await useCase.execute(id, parsed.data);
    return NextResponse.json({ success: true, data: riwayat.toJSON() });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Internal server error";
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
  const repo = new PrismaRiwayatJabatanRepository();
  const useCase = new DeleteRiwayatJabatan(repo);

  try {
    await useCase.execute(id);
    return NextResponse.json({ success: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Internal server error";
    const status = message.includes("tidak ditemukan") ? 404 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
