import type {
  PrismaClient,
  Pegawai,
  JenjangJabatan,
  Golongan,
  UnitKerja,
  PenetapanPak,
  AkBulanan,
  PredikatSkp,
  AuditLog,
  UsulanKenaikanPangkat,
  PeriodeKenaikanPangkat,
} from "@/generated/prisma/client";
import { HitungProyeksiPAK, type ProyeksiPAKResult } from "@/core/use-cases/pak/HitungProyeksiPAK";
import { NotFoundError } from "@/core/errors/domain-error";
import type { DomainError } from "@/core/errors/domain-error";
import { err, ok, type Result } from "@/shared-kernel/result";
import { getPageSkip } from "@/shared/utils/pagination";

const PAGE_SIZE = 10;

export type PegawaiHeader = Pegawai & {
  jenjangJabatan: Pick<JenjangJabatan, "nama"> | null;
  golonganRef: Pick<Golongan, "kode"> | null;
  unitKerja: Pick<UnitKerja, "name">;
};

export type PenetapanPakItem = PenetapanPak & {
  golongan: Pick<Golongan, "kode"> | null;
  /** Nilai AK kumulatif kanonis pada anchor. */
  nilaiPakAwal: number;
};

export type AkBulananItem = AkBulanan & {
  predikatSkp: Pick<PredikatSkp, "nama"> | null;
};

export type RiwayatAkItem = AuditLog;

export type UsulanItem = UsulanKenaikanPangkat & {
  golonganAwal: Pick<Golongan, "kode"> | null;
  golonganTujuan: Pick<Golongan, "kode"> | null;
  periode: Pick<PeriodeKenaikanPangkat, "nama"> | null;
};

export interface ProfilKenaikanPangkatView {
  pegawai: PegawaiHeader;
  penetapan: PenetapanPakItem[];
  totalPenetapan: number;
  pageSize: number;
  akBulanan: AkBulananItem[];
  riwayatAk: RiwayatAkItem[];
  golonganOptions: { id: string; kode: string }[];
  predikatOptions: { id: string; nama: string }[];
  periodeAktif: { id: string; nama: string }[];
  proyeksi: ProyeksiPAKResult;
  usulanList: UsulanItem[];
  tahun: number;
  asumsiPredikatId: string | undefined;
  pilihanTahun: number[];
  needsPak: boolean;
  needsAk: boolean;
}

/**
 * Use-case profil KP: agregasi seluruh data satu pegawai untuk halaman detail
 * kenaikan pangkat (penetapan PAK, capaian AK bulanan + riwayat audit,
 * proyeksi, usulan KP, periode aktif) — menggantikan query inline di halaman.
 */
export class ProfilKenaikanPangkat {
  constructor(private readonly prisma: PrismaClient) {}

  async execute(input: {
    pegawaiId: string;
    tahun: number;
    asumsiPredikatId?: string;
    penetapanPage: number;
  }): Promise<Result<ProfilKenaikanPangkatView, DomainError>> {
    const { pegawaiId: id, tahun, asumsiPredikatId, penetapanPage } = input;

    const [
      pegawai,
      penetapan,
      totalPenetapan,
      akBulanan,
      golongan,
      predikat,
      proyeksiResult,
      usulanList,
      periodeAktif,
    ] = await Promise.all([
      this.prisma.pegawai.findFirst({
        where: { id, deletedAt: null },
        include: {
          jenjangJabatan: { select: { nama: true } },
          golonganRef: { select: { kode: true } },
          unitKerja: { select: { name: true } },
        },
      }),
      this.prisma.penetapanPak.findMany({
        where: { pegawaiId: id },
        include: { golongan: { select: { kode: true } } },
        orderBy: { tanggalPak: "desc" },
        skip: getPageSkip(penetapanPage, PAGE_SIZE),
        take: PAGE_SIZE,
      }),
      this.prisma.penetapanPak.count({ where: { pegawaiId: id } }),
      this.prisma.akBulanan.findMany({
        where: { pegawaiId: id, tahun },
        include: { predikatSkp: { select: { nama: true } } },
        orderBy: { bulan: "asc" },
      }),
      this.prisma.golongan.findMany({
        select: { id: true, kode: true },
        orderBy: { batasAtas: "asc" },
      }),
      this.prisma.predikatSkp.findMany({
        select: { id: true, nama: true },
        orderBy: { pengali: "desc" },
      }),
      new HitungProyeksiPAK(this.prisma).execute(id, tahun, asumsiPredikatId),
      this.prisma.usulanKenaikanPangkat.findMany({
        where: { pegawaiId: id },
        include: {
          golonganAwal: { select: { kode: true } },
          golonganTujuan: { select: { kode: true } },
          periode: { select: { nama: true } },
        },
        orderBy: { createdAt: "desc" },
      }),
      this.prisma.periodeKenaikanPangkat.findMany({
        where: { aktif: true },
        orderBy: { tanggalEfektif: "asc" },
        select: { id: true, nama: true },
      }),
    ]);

    if (!pegawai) {
      return err(new NotFoundError(`Pegawai dengan id "${id}" tidak ditemukan`));
    }
    if (!proyeksiResult.ok) return err(proyeksiResult.error);
    const proyeksi = proyeksiResult.value;

    // A4: riwayat perubahan AK bulanan — query after main load (IDs needed first)
    const akBulananIds = akBulanan.map((a) => a.id);
    const riwayatAk =
      akBulananIds.length > 0
        ? await this.prisma.auditLog.findMany({
            where: { entity: "ak_bulanan", entityId: { in: akBulananIds } },
            orderBy: { occurredAt: "desc" },
            take: 20,
          })
        : [];

    const tahunSekarang = new Date().getFullYear();
    const pilihanTahun = [tahunSekarang - 1, tahunSekarang, tahunSekarang + 1];

    // Detect which anchoring data is missing for contextual CTAs in the alert.
    const needsPak = proyeksi.keterangan.some((k) => k.includes("Penetapan PAK"));
    const needsAk = proyeksi.keterangan.some((k) => k.includes("Capaian AK bulanan"));

    return ok({
      pegawai,
      penetapan: penetapan.map((p) => ({
        ...p,
        nilaiPakAwal:
          p.nilaiAkKumulatif ?? p.nilaiPakLama + p.nilaiAkIntegrasi,
      })),
      totalPenetapan,
      pageSize: PAGE_SIZE,
      akBulanan,
      riwayatAk,
      golonganOptions: golongan,
      predikatOptions: predikat,
      periodeAktif,
      proyeksi,
      usulanList,
      tahun,
      asumsiPredikatId,
      pilihanTahun,
      needsPak,
      needsAk,
    });
  }
}
