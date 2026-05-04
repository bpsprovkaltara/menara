import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/infrastructure/auth";
import { PrismaDokumenKepegawaianRepository } from "@/infrastructure/database/repositories/PrismaDokumenKepegawaianRepository";
import { GetDokumenKepegawaian } from "@/core/use-cases/dokumen-kepegawaian/GetDokumenKepegawaian";
import { UpdateDokumenKepegawaian } from "@/core/use-cases/dokumen-kepegawaian/UpdateDokumenKepegawaian";
import { DeleteDokumenKepegawaian } from "@/core/use-cases/dokumen-kepegawaian/DeleteDokumenKepegawaian";
import { updateDokumenKepegawaianSchema } from "@/shared/validations/dokumen-kepegawaian.validation";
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
  const repo = new PrismaDokumenKepegawaianRepository();
  const useCase = new GetDokumenKepegawaian(repo);

  try {
    const dokumen = await useCase.execute(id);
    return NextResponse.json({ success: true, data: dokumen.toJSON() });
  } catch {
    return NextResponse.json(
      { error: "Dokumen kepegawaian tidak ditemukan" },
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
  const parsed = updateDokumenKepegawaianSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.issues },
      { status: 400 }
    );
  }

  const repo = new PrismaDokumenKepegawaianRepository();
  const useCase = new UpdateDokumenKepegawaian(repo);

  try {
    const dokumen = await useCase.execute(id, parsed.data);
    return NextResponse.json({ success: true, data: dokumen.toJSON() });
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
  const repo = new PrismaDokumenKepegawaianRepository();
  const useCase = new DeleteDokumenKepegawaian(repo);

  try {
    await useCase.execute(id);
    return NextResponse.json({ success: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Internal server error";
    const status = message.includes("tidak ditemukan") ? 404 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
