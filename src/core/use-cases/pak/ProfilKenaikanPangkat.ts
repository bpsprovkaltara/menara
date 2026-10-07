import type { IPakQuery, PakPegawaiHeaderRow } from "@/core/repositories/IPakQuery";
import { HitungProyeksiPAK, type ProyeksiPAKResult } from "@/core/use-cases/pak/HitungProyeksiPAK";
import type { AppRole } from "@/generated/prisma/enums";
import { NotFoundError } from "@/core/errors/domain-error";
import type { DomainError } from "@/core/errors/domain-error";
import { err, ok, type Result } from "@/shared-kernel/result";
import { getPageSkip } from "@/shared/utils/pagination";
import { allowedTransisiUsulan, type UsulanWorkflowStatus } from "@/shared/lib/usulan-gate";

const PAGE_SIZE = 10;

export type PegawaiHeader = PakPegawaiHeaderRow;

export type PenetapanPakItem = {
  id: string;
  tanggalPak: Date;
  golongan: { kode: string } | null;
  /** Nilai AK kumulatif kanonis pada anchor. */
  nilaiPakAwal: number;
  targetAkSnapshot: number | null;
  basisAk: string;
  sumberData: string;
  sourceRow: number | null;
  bahanDinilai: string | null;
};

export type AkBulananItem = {
  id: string;
  bulan: number;
  sumberAk: string;
  akManual: number | null;
  akFinal: number;
  predikatSkp: { nama: string } | null;
};

export type RiwayatAkItem = {
  id: string;
  entity: string;
  entityId: string;
  action: string;
  occurredAt: Date;
};

export type UsulanItem = {
  id: string;
  periodeId: string | null;
  golonganAwalId: string | null;
  golonganTujuanId: string | null;
  akSaatUsul: number;
  statusAk: boolean;
  statusDokumen: string;
  statusUjiKompetensi: string;
  statusUsulan: string;
  catatanVerifikator: string | null;
  createdAt: Date;
  golonganAwal: { kode: string } | null;
  golonganTujuan: { kode: string } | null;
  periode: { nama: string } | null;
  /** Transisi status yang boleh ditawarkan server untuk aktor ini. */
  allowedTransitions: UsulanWorkflowStatus[];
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
  constructor(
    private readonly query: IPakQuery,
    private readonly hitungProyeksi: HitungProyeksiPAK
  ) {}

  async execute(input: {
    pegawaiId: string;
    tahun: number;
    asumsiPredikatId?: string;
    penetapanPage: number;
    /** Peran aktor — menentukan transisi yang ditawarkan per usulan. */
    actorRole: AppRole;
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
      this.query.findPegawaiHeader(id),
      this.query.findPenetapanPage(
        id,
        getPageSkip(penetapanPage, PAGE_SIZE),
        PAGE_SIZE
      ),
      this.query.countPenetapan(id),
      this.query.findAkBulananDetail(id, tahun),
      this.query.listGolonganOptions(),
      this.query.listPredikatOptions(),
      this.hitungProyeksi.execute(id, tahun, asumsiPredikatId),
      this.query.findUsulanByPegawai(id),
      this.query.listPeriodeAktifOptions(),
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
        ? await this.query.findRiwayatAk(akBulananIds)
        : [];

    const tahunSekarang = new Date().getFullYear();
    const pilihanTahun = [tahunSekarang - 1, tahunSekarang, tahunSekarang + 1];

    // Detect which anchoring data is missing for contextual CTAs in the alert.
    const needsPak = proyeksi.missingData.includes("PENETAPAN_PAK");
    const needsAk = proyeksi.missingData.includes("AK_BULANAN");

    return ok({
      pegawai,
      penetapan: penetapan.map((p) => ({
        id: p.id,
        tanggalPak: p.tanggalPak,
        golongan: p.golongan ? { kode: p.golongan.kode } : null,
        nilaiPakAwal:
          p.nilaiAkKumulatif ?? p.nilaiPakLama + p.nilaiAkIntegrasi,
        targetAkSnapshot: p.targetAkSnapshot ?? null,
        basisAk: p.basisAk,
        sumberData: p.sumberData,
        sourceRow: p.sourceRow,
        bahanDinilai: p.bahanDinilai,
      })),
      totalPenetapan,
      pageSize: PAGE_SIZE,
      akBulanan,
      riwayatAk,
      golonganOptions: golongan,
      predikatOptions: predikat,
      periodeAktif,
      proyeksi,
      usulanList: usulanList.map((u) => ({
        ...u,
        allowedTransitions: allowedTransisiUsulan(
          u.statusUsulan,
          input.actorRole
        ),
      })),
      tahun,
      asumsiPredikatId,
      pilihanTahun,
      needsPak,
      needsAk,
    });
  }
}
