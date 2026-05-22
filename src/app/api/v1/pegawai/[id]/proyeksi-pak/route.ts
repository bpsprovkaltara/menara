import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/infrastructure/auth";
import { prisma } from "@/infrastructure/database/prisma/client";
import { HitungProyeksiPAK } from "@/core/use-cases/pak/HitungProyeksiPAK";
import { tahunQuerySchema } from "@/shared/validations/pak.validation";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const parsed = tahunQuerySchema.safeParse(
    Object.fromEntries(req.nextUrl.searchParams)
  );
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.issues },
      { status: 400 }
    );
  }

  const tahun = parsed.data.tahun ?? new Date().getFullYear();

  try {
    const data = await new HitungProyeksiPAK(prisma).execute(id, tahun);
    return NextResponse.json({ success: true, data });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Internal server error";
    const status = message.includes("tidak ditemukan") ? 404 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
