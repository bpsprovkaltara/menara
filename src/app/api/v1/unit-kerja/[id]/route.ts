import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/infrastructure/auth";
import { PrismaUnitKerjaRepository } from "@/infrastructure/database/repositories/PrismaUnitKerjaRepository";
import { GetUnitKerja } from "@/core/use-cases/unit-kerja/GetUnitKerja";
import { UpdateUnitKerja } from "@/core/use-cases/unit-kerja/UpdateUnitKerja";
import { DeleteUnitKerja } from "@/core/use-cases/unit-kerja/DeleteUnitKerja";
import { updateUnitKerjaSchema } from "@/shared/validations/unit-kerja.validation";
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
  const repo = new PrismaUnitKerjaRepository();
  const useCase = new GetUnitKerja(repo);

  try {
    const unitKerja = await useCase.execute(id);
    return NextResponse.json({ success: true, data: unitKerja.toJSON() });
  } catch {
    return NextResponse.json({ error: "Unit kerja tidak ditemukan" }, { status: 404 });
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
  const parsed = updateUnitKerjaSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.issues },
      { status: 400 }
    );
  }

  const repo = new PrismaUnitKerjaRepository();
  const useCase = new UpdateUnitKerja(repo);

  try {
    const unitKerja = await useCase.execute(id, parsed.data);
    return NextResponse.json({ success: true, data: unitKerja.toJSON() });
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

  if (session.user.role !== AdminRole.SUPER_ADMIN) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  const repo = new PrismaUnitKerjaRepository();
  const useCase = new DeleteUnitKerja(repo);

  try {
    await useCase.execute(id);
    return NextResponse.json({ success: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Internal server error";
    const status = message.includes("tidak ditemukan") ? 404 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
