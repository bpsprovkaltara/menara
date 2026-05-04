import { NextRequest, NextResponse } from "next/server";
import { PrismaPegawaiRepository } from "@/infrastructure/database/repositories/PrismaPegawaiRepository";
import { GetPegawai } from "@/core/use-cases/pegawai/GetPegawai";

/**
 * GET /api/internal/pegawai/[id]
 * Fetch a single pegawai by ID for internal service-to-service use.
 */
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const repo = new PrismaPegawaiRepository();
  const useCase = new GetPegawai(repo);

  try {
    const pegawai = await useCase.execute(id);
    return NextResponse.json({ success: true, data: pegawai.toJSON() });
  } catch {
    return NextResponse.json(
      { error: `Pegawai dengan id "${id}" tidak ditemukan` },
      { status: 404 }
    );
  }
}
