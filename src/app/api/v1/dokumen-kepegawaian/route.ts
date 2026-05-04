import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/infrastructure/auth";
import { PrismaDokumenKepegawaianRepository } from "@/infrastructure/database/repositories/PrismaDokumenKepegawaianRepository";
import { ListDokumenKepegawaian } from "@/core/use-cases/dokumen-kepegawaian/ListDokumenKepegawaian";
import { CreateDokumenKepegawaian } from "@/core/use-cases/dokumen-kepegawaian/CreateDokumenKepegawaian";
import {
  listDokumenKepegawaianSchema,
  createDokumenKepegawaianSchema,
} from "@/shared/validations/dokumen-kepegawaian.validation";
import { AdminRole } from "@/generated/prisma/client";

export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = req.nextUrl;
  const parsed = listDokumenKepegawaianSchema.safeParse(Object.fromEntries(searchParams));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.issues },
      { status: 400 }
    );
  }

  const repo = new PrismaDokumenKepegawaianRepository();
  const useCase = new ListDokumenKepegawaian(repo);
  const { data, total } = await useCase.execute(parsed.data);

  return NextResponse.json({
    success: true,
    data: data.map((d) => d.toJSON()),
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
  const parsed = createDokumenKepegawaianSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.issues },
      { status: 400 }
    );
  }

  const repo = new PrismaDokumenKepegawaianRepository();
  const useCase = new CreateDokumenKepegawaian(repo);

  try {
    const dokumen = await useCase.execute({
      ...parsed.data,
      uploadedById: parsed.data.uploadedById ?? session.user.id,
    });
    return NextResponse.json(
      { success: true, data: dokumen.toJSON() },
      { status: 201 }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 422 });
  }
}
