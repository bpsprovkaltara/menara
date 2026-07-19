import { randomUUID } from "crypto";
import type { PrismaClient } from "@/generated/prisma/client";
import type { IUsulanKenaikanPangkatRepository } from "@/core/repositories/IUsulanKenaikanPangkatRepository";
import type { UsulanKenaikanPangkat } from "@/core/entities/UsulanKenaikanPangkat";
import { ConflictError, NotFoundError } from "@/core/errors/domain-error";
import type { DomainError } from "@/core/errors/domain-error";
import { ok, err, type Result } from "@/shared-kernel/result";
import { cariPeriodeUsulanTerdekat } from "@/shared/utils/pak";
import { hitungAkUsulan } from "./hitung-ak-usulan";

export const AK_USULAN_FORMULA_VERSION = "AK_USULAN_V2";

export interface BuatUsulanInput {
  pegawaiId: string;
  /** Admin override — auto-computed if not provided. */
  periodeId?: string | null;
  golonganAwalId?: string | null;
  golonganTujuanId?: string | null;
  akSaatUsul?: number | null;
  statusDokumen?: "BELUM_LENGKAP" | "LENGKAP";
  statusUjiKompetensi?: "TIDAK_PERLU" | "PERLU" | "LULUS";
  catatanVerifikator?: string | null;
  createdBy?: string | null;
}

export class BuatUsulan {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly repo: IUsulanKenaikanPangkatRepository
  ) {}

  async execute(
    input: BuatUsulanInput
  ): Promise<Result<UsulanKenaikanPangkat, DomainError>> {
    // Guard: pegawai must exist
    const pegawai = await this.prisma.pegawai.findUnique({
      where: { id: input.pegawaiId, deletedAt: null },
      include: {
        golonganRef: true,
        jenjangJabatan: true,
      },
    });
    if (!pegawai) {
      return err(new NotFoundError(`Pegawai "${input.pegawaiId}" tidak ditemukan.`));
    }

    // Guard: no active usulan already exists
    const activeCount = await this.repo.countActive(input.pegawaiId);
    if (activeCount > 0) {
      return err(
        new ConflictError(
          "Pegawai ini sudah memiliki usulan kenaikan pangkat yang masih aktif (DRAFT/SIAP_VERIFIKASI/SIAP_USUL). Selesaikan atau hapus usulan yang ada terlebih dahulu."
        )
      );
    }

    // Resolve golonganAwal
    const golonganAwalId = input.golonganAwalId ?? pegawai.golonganId ?? null;

    // Auto-compute akSaatUsul + statusAk — admin override respected
    let akSaatUsul: number;
    let statusAk: boolean;
    let golonganAwalMeta: { id: string; kode: string; batasAtas: number } | null = null;

    if (input.akSaatUsul != null) {
      akSaatUsul = input.akSaatUsul;
      const golongan = golonganAwalId
        ? await this.prisma.golongan.findUnique({
            where: { id: golonganAwalId },
            select: { id: true, kode: true, batasAtas: true },
          })
        : null;
      const latestPak = await this.prisma.penetapanPak.findFirst({
        where: { pegawaiId: input.pegawaiId },
        orderBy: { periodeAkhir: "desc" },
        select: { targetAkSnapshot: true },
      });
      golonganAwalMeta = golongan;
      const targetAk =
        latestPak?.targetAkSnapshot ?? golongan?.batasAtas ?? null;
      statusAk = targetAk != null ? akSaatUsul >= targetAk : false;
    } else {
      // A1: shared helper; fetches PAK, AkBulanan, and golongan in one pass
      const computed = await hitungAkUsulan(
        this.prisma,
        input.pegawaiId,
        golonganAwalId
      );
      akSaatUsul = computed.akSaatUsul;
      statusAk = computed.statusAk;
      golonganAwalMeta = computed.golonganAwal;
    }

    // Auto-compute golonganTujuanId (next golongan by batasBawah ordering)
    let golonganTujuanId = input.golonganTujuanId ?? null;
    let golonganTujuanKodeSnapshot: string | null = null;
    if (golonganTujuanId == null && golonganAwalMeta != null) {
      const next = await this.prisma.golongan.findFirst({
        where: {
          batasBawah: { gte: golonganAwalMeta.batasAtas },
          id: { not: golonganAwalMeta.id },
        },
        select: { id: true, kode: true },
        orderBy: { batasBawah: "asc" },
      });
      golonganTujuanId = next?.id ?? null;
      golonganTujuanKodeSnapshot = next?.kode ?? null;
    } else if (golonganTujuanId != null) {
      const golonganTujuan = await this.prisma.golongan.findUnique({
        where: { id: golonganTujuanId },
        select: { kode: true },
      });
      golonganTujuanKodeSnapshot = golonganTujuan?.kode ?? null;
    }

    // Auto-compute statusUjiKompetensi (PERLU if crossing jenjang)
    let statusUjiKompetensi: "TIDAK_PERLU" | "PERLU" | "LULUS" =
      input.statusUjiKompetensi ?? "TIDAK_PERLU";
    if (input.statusUjiKompetensi == null && golonganAwalMeta && golonganTujuanId) {
      const golonganTujuan = await this.prisma.golongan.findUnique({
        where: { id: golonganTujuanId },
      });
      if (golonganTujuan) {
        const [akfAwal, akfTujuan] = await Promise.all([
          this.prisma.akFungsional.findFirst({
            where: { golongan: golonganAwalMeta.kode },
            select: { jenjang: true },
          }),
          this.prisma.akFungsional.findFirst({
            where: { golongan: golonganTujuan.kode },
            select: { jenjang: true },
          }),
        ]);
        if (akfAwal && akfTujuan && akfAwal.jenjang !== akfTujuan.jenjang) {
          statusUjiKompetensi = "PERLU";
        }
      }
    }

    // Auto-compute periodeId (nearest active period if statusAk = true)
    let periodeId = input.periodeId ?? null;
    let periodeNamaSnapshot: string | null = null;
    let periodeTanggalEfektifSnapshot: Date | null = null;
    if (periodeId == null && statusAk) {
      const now = new Date();
      const periodes = await this.prisma.periodeKenaikanPangkat.findMany({
        where: { aktif: true },
        select: { id: true, tahun: true, tanggalEfektif: true, nama: true },
      });
      const periodeItems = periodes.map((p) => ({
        id: p.id,
        tahun: p.tahun,
        bulan: p.tanggalEfektif.getMonth() + 1,
        nama: p.nama,
        tanggalEfektif: p.tanggalEfektif,
      }));
      const found = cariPeriodeUsulanTerdekat(
        { tahun: now.getFullYear(), bulan: now.getMonth() + 1 },
        periodeItems
      );
      periodeId = found?.id ?? null;
      periodeNamaSnapshot = found?.nama ?? null;
      periodeTanggalEfektifSnapshot = found?.tanggalEfektif ?? null;
    } else if (periodeId != null) {
      const periode = await this.prisma.periodeKenaikanPangkat.findUnique({
        where: { id: periodeId },
        select: { nama: true, tanggalEfektif: true },
      });
      periodeNamaSnapshot = periode?.nama ?? null;
      periodeTanggalEfektifSnapshot = periode?.tanggalEfektif ?? null;
    }

    const computedAt = new Date();

    const usulan = await this.repo.create({
      id: randomUUID(),
      pegawaiId: input.pegawaiId,
      periodeId,
      golonganAwalId,
      golonganTujuanId,
      akSaatUsul,
      statusAk,
      statusDokumen: input.statusDokumen ?? "BELUM_LENGKAP",
      statusUjiKompetensi,
      statusUsulan: "DRAFT",
      pegawaiNipSnapshot: pegawai.nip,
      pegawaiNamaSnapshot: pegawai.namaLengkap,
      golonganAwalKodeSnapshot: golonganAwalMeta?.kode ?? pegawai.golongan ?? null,
      golonganTujuanKodeSnapshot,
      periodeNamaSnapshot,
      periodeTanggalEfektifSnapshot,
      akFormulaVersion: AK_USULAN_FORMULA_VERSION,
      computedAt,
      catatanVerifikator: input.catatanVerifikator ?? null,
      createdBy: input.createdBy ?? null,
    });

    return ok(usulan);
  }
}
