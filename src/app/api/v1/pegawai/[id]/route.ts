import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/infrastructure/auth";
import { PrismaPegawaiRepository } from "@/infrastructure/database/repositories/PrismaPegawaiRepository";
import { GetPegawai } from "@/core/use-cases/pegawai/GetPegawai";
import { UpdatePegawai } from "@/core/use-cases/pegawai/UpdatePegawai";
import { DeletePegawai } from "@/core/use-cases/pegawai/DeletePegawai";
import { updatePegawaiSchema } from "@/shared/validations/pegawai.validation";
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
  const repo = new PrismaPegawaiRepository();
  const useCase = new GetPegawai(repo);

  try {
    const pegawai = await useCase.execute(id);
    return NextResponse.json({ success: true, data: pegawai.toJSON() });
  } catch {
    return NextResponse.json({ error: "Pegawai tidak ditemukan" }, { status: 404 });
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
  const parsed = updatePegawaiSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.issues },
      { status: 400 }
    );
  }

  const repo = new PrismaPegawaiRepository();
  const useCase = new UpdatePegawai(repo);

  try {
    const pegawai = await useCase.execute(id, parsed.data);
    return NextResponse.json({ success: true, data: pegawai.toJSON() });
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

  if (session.user.role !== AdminRole.SUPER_ADMIN && session.user.role !== AdminRole.HR_ADMIN) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  const repo = new PrismaPegawaiRepository();
  const useCase = new DeletePegawai(repo);

  try {
    await useCase.execute(id);
    return NextResponse.json({ success: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Internal server error";
    const status = message.includes("tidak ditemukan") ? 404 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
