import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/infrastructure/auth";
import { PrismaPenetapanPakRepository } from "@/infrastructure/database/repositories/PrismaPenetapanPakRepository";
import { GetPenetapanPak } from "@/core/use-cases/penetapan-pak/GetPenetapanPak";
import { UpdatePenetapanPak } from "@/core/use-cases/penetapan-pak/UpdatePenetapanPak";
import { DeletePenetapanPak } from "@/core/use-cases/penetapan-pak/DeletePenetapanPak";
import { updatePenetapanPakSchema } from "@/shared/validations/penetapan-pak.validation";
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
  const repo = new PrismaPenetapanPakRepository();
  const useCase = new GetPenetapanPak(repo);

  try {
    const penetapan = await useCase.execute(id);
    return NextResponse.json({ success: true, data: penetapan.toJSON() });
  } catch {
    return NextResponse.json(
      { error: "Penetapan PAK tidak ditemukan" },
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
  const parsed = updatePenetapanPakSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.issues },
      { status: 400 }
    );
  }

  const repo = new PrismaPenetapanPakRepository();
  const useCase = new UpdatePenetapanPak(repo);

  try {
    const penetapan = await useCase.execute(id, parsed.data);
    return NextResponse.json({ success: true, data: penetapan.toJSON() });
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
  const repo = new PrismaPenetapanPakRepository();
  const useCase = new DeletePenetapanPak(repo);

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
