import { NextRequest, NextResponse } from "next/server";
import { PrismaPegawaiRepository } from "@/infrastructure/database/repositories/PrismaPegawaiRepository";
import { ListPegawai } from "@/core/use-cases/pegawai/ListPegawai";
import { GetPegawai } from "@/core/use-cases/pegawai/GetPegawai";

/**
 * GET /api/internal/pegawai
 * Query params:
 *   - nip=xxx          → fetch single pegawai by NIP
 *   - ids=id1,id2,...  → bulk fetch by IDs
 *   - (none)           → returns 400
 */
export async function GET(req: NextRequest) {
  const repo = new PrismaPegawaiRepository();
  const { searchParams } = req.nextUrl;

  const nip = searchParams.get("nip");
  const idsParam = searchParams.get("ids");

  if (nip) {
    const useCase = new GetPegawai(repo);
    try {
      const pegawai = await useCase.executeByNip(nip);
      return NextResponse.json({ success: true, data: pegawai.toJSON() });
    } catch {
      return NextResponse.json(
        { error: `Pegawai dengan NIP "${nip}" tidak ditemukan` },
        { status: 404 }
      );
    }
  }

  if (idsParam) {
    const ids = idsParam
      .split(",")
      .map((id) => id.trim())
      .filter(Boolean);

    if (ids.length === 0) {
      return NextResponse.json({ error: "Parameter ids kosong" }, { status: 400 });
    }

    const useCase = new ListPegawai(repo);
    const data = await useCase.executeByIds(ids);
    return NextResponse.json({
      success: true,
      data: data.map((p) => p.toJSON()),
      total: data.length,
    });
  }

  return NextResponse.json(
    { error: "Berikan query parameter: nip atau ids" },
    { status: 400 }
  );
}
