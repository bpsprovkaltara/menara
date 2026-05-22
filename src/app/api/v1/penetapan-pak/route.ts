import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/infrastructure/auth";
import { PrismaPenetapanPakRepository } from "@/infrastructure/database/repositories/PrismaPenetapanPakRepository";
import { ListPenetapanPak } from "@/core/use-cases/penetapan-pak/ListPenetapanPak";
import { CreatePenetapanPak } from "@/core/use-cases/penetapan-pak/CreatePenetapanPak";
import {
  listPenetapanPakSchema,
  createPenetapanPakSchema,
} from "@/shared/validations/penetapan-pak.validation";
import { AdminRole } from "@/generated/prisma/client";

export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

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
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (session.user.role === AdminRole.HR_VIEWER) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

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
