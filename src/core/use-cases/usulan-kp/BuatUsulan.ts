import { randomUUID } from "crypto";
import type { PrismaClient } from "@/generated/prisma/client";
import type { IUsulanKenaikanPangkatRepository } from "@/core/repositories/IUsulanKenaikanPangkatRepository";
import type { UsulanKenaikanPangkat } from "@/core/entities/UsulanKenaikanPangkat";
import { ConflictError, NotFoundError } from "@/core/errors/domain-error";
import type { DomainError } from "@/core/errors/domain-error";
import { ok, err, type Result } from "@/shared-kernel/result";
import { cariPeriodeUsulanTerdekat } from "@/shared/utils/pak";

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

    // Auto-compute akSaatUsul if not provided
    let akSaatUsul = input.akSaatUsul ?? null;
    if (akSaatUsul == null) {
      const latestPak = await this.prisma.penetapanPak.findFirst({
        where: { pegawaiId: input.pegawaiId },
        orderBy: { tanggalPak: "desc" },
      });
      const nilaiPakAwal = latestPak
        ? latestPak.nilaiPakLama + latestPak.nilaiAkIntegrasi
        : 0;

      const tahunSekarang = new Date().getFullYear();
      const akBulananRows = await this.prisma.akBulanan.findMany({
        where: { pegawaiId: input.pegawaiId, tahun: tahunSekarang },
        select: { akFinal: true },
      });
      const totalAkTahun = akBulananRows.reduce((s, r) => s + r.akFinal, 0);
      akSaatUsul = Math.round((nilaiPakAwal + totalAkTahun) * 1e4) / 1e4;
    }

    // Resolve golonganAwal
    const golonganAwalId = input.golonganAwalId ?? pegawai.golonganId ?? null;
    const golonganAwal = golonganAwalId
      ? await this.prisma.golongan.findUnique({ where: { id: golonganAwalId } })
      : null;

    // Auto-compute statusAk
    const statusAk = golonganAwal != null ? akSaatUsul >= golonganAwal.batasAtas : false;

    // Auto-compute golonganTujuanId (next golongan by batasBawah ordering)
    let golonganTujuanId = input.golonganTujuanId ?? null;
    if (golonganTujuanId == null && golonganAwal != null) {
      const next = await this.prisma.golongan.findFirst({
        where: { batasBawah: { gte: golonganAwal.batasAtas }, id: { not: golonganAwal.id } },
        orderBy: { batasBawah: "asc" },
      });
      golonganTujuanId = next?.id ?? null;
    }

    // Auto-compute statusUjiKompetensi (PERLU if crossing jenjang)
    let statusUjiKompetensi: "TIDAK_PERLU" | "PERLU" | "LULUS" =
      input.statusUjiKompetensi ?? "TIDAK_PERLU";
    if (input.statusUjiKompetensi == null && golonganAwal && golonganTujuanId) {
      const golonganTujuan = await this.prisma.golongan.findUnique({
        where: { id: golonganTujuanId },
      });
      if (golonganTujuan) {
        const [akfAwal, akfTujuan] = await Promise.all([
          this.prisma.akFungsional.findFirst({
            where: { golongan: golonganAwal.kode },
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
    }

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
      catatanVerifikator: input.catatanVerifikator ?? null,
      createdBy: input.createdBy ?? null,
    });

    return ok(usulan);
  }
}
