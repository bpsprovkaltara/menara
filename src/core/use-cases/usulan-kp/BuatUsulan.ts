import { randomUUID } from "crypto";
import type { IUsulanKpStore } from "@/core/repositories/IUsulanKpStore";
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
    private readonly store: IUsulanKpStore,
    private readonly repo: IUsulanKenaikanPangkatRepository
  ) {}

  async execute(
    input: BuatUsulanInput
  ): Promise<Result<UsulanKenaikanPangkat, DomainError>> {
    // Guard: pegawai must exist
    const pegawai = await this.store.findPegawaiUntukUsulan(input.pegawaiId);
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
    let golonganAwalMeta: { id: string; kode: string; batasAtas: number | null } | null = null;

    if (input.akSaatUsul != null) {
      akSaatUsul = input.akSaatUsul;
      const golongan = golonganAwalId
        ? await this.store.findGolongan(golonganAwalId)
        : null;
      const targetAkSnapshot = await this.store.findLatestTargetAkSnapshot(
        input.pegawaiId
      );
      golonganAwalMeta = golongan;
      const targetAk = targetAkSnapshot ?? golongan?.batasAtas ?? null;
      statusAk = targetAk != null ? akSaatUsul >= targetAk : false;
    } else {
      // A1: shared helper; fetches PAK, AkBulanan, and golongan in one pass
      const computed = await hitungAkUsulan(
        this.store,
        input.pegawaiId,
        golonganAwalId
      );
      akSaatUsul = computed.akSaatUsul;
      statusAk = computed.statusAk;
      golonganAwalMeta = computed.golonganAwal;
    }

    // Auto-compute golonganTujuanId (next golongan by batasBawah ordering)
    let golonganTujuanId = input.golonganTujuanId ?? null;
    let golonganTujuanKode: string | null = null;
    if (
      golonganTujuanId == null &&
      golonganAwalMeta != null &&
      golonganAwalMeta.batasAtas != null
    ) {
      const next = await this.store.findNextGolongan(
        golonganAwalMeta.batasAtas,
        golonganAwalMeta.id
      );
      golonganTujuanId = next?.id ?? null;
      golonganTujuanKode = next?.kode ?? null;
    } else if (golonganTujuanId != null) {
      golonganTujuanKode =
        (await this.store.findGolongan(golonganTujuanId))?.kode ?? null;
    }

    // Auto-compute statusUjiKompetensi (PERLU if crossing jenjang)
    let statusUjiKompetensi: "TIDAK_PERLU" | "PERLU" | "LULUS" =
      input.statusUjiKompetensi ?? "TIDAK_PERLU";
    if (
      input.statusUjiKompetensi == null &&
      golonganAwalMeta &&
      golonganTujuanKode != null
    ) {
      const [jenjangAwal, jenjangTujuan] = await Promise.all([
        this.store.findJenjangAkFungsional(golonganAwalMeta.kode),
        this.store.findJenjangAkFungsional(golonganTujuanKode),
      ]);
      if (jenjangAwal != null && jenjangTujuan != null && jenjangAwal !== jenjangTujuan) {
        statusUjiKompetensi = "PERLU";
      }
    }

    // Auto-compute periodeId (nearest active period if statusAk = true)
    let periodeId = input.periodeId ?? null;
    let periodeNamaSnapshot: string | null = null;
    let periodeTanggalEfektifSnapshot: Date | null = null;
    if (periodeId == null && statusAk) {
      const now = new Date();
      const periodes = await this.store.findPeriodeAktif();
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
      const periode = await this.store.findPeriode(periodeId);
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
      golonganAwalKodeSnapshot: golonganAwalMeta?.kode ?? pegawai.golonganKode ?? null,
      golonganTujuanKodeSnapshot: golonganTujuanKode,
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
