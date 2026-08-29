import { FormasiJabatan } from "@/core/entities/FormasiJabatan";
import {
  JenisJabatan,
  StatusPegawai,
  type PrismaClient,
} from "@/generated/prisma/client";
import type { DomainError } from "@/core/errors/domain-error";
import { ok, type Result } from "@/shared-kernel/result";

export interface RekomendasiPegawaiInput {
  id: string;
  unitKerjaId: string;
  namaLengkap: string;
  nip: string;
  jabatan: string;
  jabatanPenugasan: string | null;
  jenisJabatan: JenisJabatan;
  jenjangJabatanId: string | null;
  status: StatusPegawai;
  deletedAt: Date | null;
  activeAssignmentCount: number;
}

export interface RekomendasiPenugasanItem {
  id: string;
  namaLengkap: string;
  nip: string;
  jabatan: string;
  jabatanPenugasan: string | null;
  jenisJabatan: JenisJabatan;
  jenjangJabatanId: string | null;
  score: number;
  alasan: string[];
}

function tokenize(value: string): Set<string> {
  const stopwords = new Set(["jabatan", "ahli", "bps", "pada", "di"]);
  return new Set(
    value
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .map((token) => token.trim())
      .filter((token) => token.length >= 3 && !stopwords.has(token))
  );
}

function scoreNamaJabatan(formasiNama: string, pegawaiJabatan: string): number {
  const formasiTokens = tokenize(formasiNama);
  const pegawaiTokens = tokenize(pegawaiJabatan);
  if (formasiTokens.size === 0 || pegawaiTokens.size === 0) return 0;

  let matches = 0;
  for (const token of formasiTokens) {
    if (pegawaiTokens.has(token)) matches += 1;
  }

  return matches / formasiTokens.size;
}

export function buildRekomendasiPenugasan(
  formasi: FormasiJabatan,
  pegawai: RekomendasiPegawaiInput[],
  limit = 10
): RekomendasiPenugasanItem[] {
  return pegawai
    .filter(
      (p) =>
        p.status === StatusPegawai.AKTIF &&
        p.deletedAt === null &&
        p.unitKerjaId === formasi.satkerId &&
        p.activeAssignmentCount === 0
    )
    .map((p) => {
      const alasan: string[] = ["Satu satuan kerja"];
      let score = 1;

      if (p.jenisJabatan === formasi.jenisJabatan) {
        score += 4;
        alasan.push("Jenis jabatan sama");
      }
      if (
        formasi.jenjangJabatanId !== null &&
        p.jenjangJabatanId === formasi.jenjangJabatanId
      ) {
        score += 3;
        alasan.push("Jenjang jabatan sama");
      }

      const jabatanPegawai = p.jabatanPenugasan ?? p.jabatan;
      const similarity = scoreNamaJabatan(formasi.namaJabatan, jabatanPegawai);
      if (similarity > 0) {
        score += Math.round(similarity * 4);
        alasan.push("Nama jabatan mirip");
      }

      return {
        id: p.id,
        namaLengkap: p.namaLengkap,
        nip: p.nip,
        jabatan: p.jabatan,
        jabatanPenugasan: p.jabatanPenugasan,
        jenisJabatan: p.jenisJabatan,
        jenjangJabatanId: p.jenjangJabatanId,
        score,
        alasan,
      };
    })
    .sort(
      (a, b) =>
        b.score - a.score || a.namaLengkap.localeCompare(b.namaLengkap)
    )
    .slice(0, limit);
}

export class RekomendasiPenugasan {
  constructor(private readonly prisma: PrismaClient) {}

  async execute(
    formasiJabatanId: string,
    limit = 10
  ): Promise<Result<RekomendasiPenugasanItem[], DomainError>> {
    const formasiRow = await this.prisma.formasiJabatan.findFirst({
      where: { id: formasiJabatanId, deletedAt: null },
      include: {
        jabatan: {
          select: { nama: true, jenisJabatan: true, jenjangJabatanId: true },
        },
      },
    });

    if (!formasiRow) {
      return ok([]);
    }

    const formasi = FormasiJabatan.reconstitute({
      ...formasiRow,
      namaJabatan: formasiRow.jabatan.nama,
      jenisJabatan: formasiRow.jabatan.jenisJabatan,
      jenjangJabatanId: formasiRow.jabatan.jenjangJabatanId,
    });
    const pegawai = await this.prisma.pegawai.findMany({
      where: {
        unitKerjaId: formasi.satkerId,
        status: StatusPegawai.AKTIF,
        deletedAt: null,
        penugasanJabatan: { none: { tglSelesai: null } },
      },
      select: {
        id: true,
        unitKerjaId: true,
        namaLengkap: true,
        nip: true,
        jabatan: true,
        jabatanPenugasan: true,
        jenisJabatan: true,
        jenjangJabatanId: true,
        status: true,
        deletedAt: true,
        _count: {
          select: { penugasanJabatan: { where: { tglSelesai: null } } },
        },
      },
      orderBy: { namaLengkap: "asc" },
      take: Math.max(limit * 4, limit),
    });

    return ok(buildRekomendasiPenugasan(
      formasi,
      pegawai.map((p) => ({
        ...p,
        activeAssignmentCount: p._count.penugasanJabatan,
      })),
      limit
    ));
  }
}
