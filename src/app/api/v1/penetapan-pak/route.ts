import { NextRequest, NextResponse } from "next/server";
import { requireRole, requireWrite } from "@/shared/lib/authz";
import { PrismaPenetapanPakRepository } from "@/infrastructure/database/repositories/PrismaPenetapanPakRepository";
import { ListPenetapanPak } from "@/core/use-cases/penetapan-pak/ListPenetapanPak";
import { CreatePenetapanPak } from "@/core/use-cases/penetapan-pak/CreatePenetapanPak";
import { AdminRole } from "@/generated/prisma/client";
import {
  listPenetapanPakSchema,
  createPenetapanPakSchema,
} from "@/shared/validations/penetapan-pak.validation";

export async function GET(req: NextRequest) {
  const s = await requireRole([AdminRole.SUPER_ADMIN, AdminRole.HR_ADMIN, AdminRole.HR_VIEWER]);
  if (s instanceof NextResponse) return s;

  const { searchParams } = req.nextUrl;
  const parsed = listPenetapanPakSchema.safeParse(
    Object.fromEntries(searchParams)
  );
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.issues },
      { status: 400 }
    );
  }

  const repo = new PrismaPenetapanPakRepository();
  const useCase = new ListPenetapanPak(repo);
  const { data, total } = await useCase.execute(parsed.data);

  return NextResponse.json({
    success: true,
    data: data.map((p) => p.toJSON()),
    total,
  });
}

export async function POST(req: NextRequest) {
  const s = await requireWrite();
  if (s instanceof NextResponse) return s;

  const body = await req.json().catch(() => null);
  const parsed = createPenetapanPakSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.issues },
      { status: 400 }
    );
  }

  const repo = new PrismaPenetapanPakRepository();
  const useCase = new CreatePenetapanPak(repo);

  try {
    const penetapan = await useCase.execute(parsed.data);
    return NextResponse.json(
      { success: true, data: penetapan.toJSON() },
      { status: 201 }
    );
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 422 });
  }
}
