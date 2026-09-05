/**
 * Modul: Use case: TambahkanAnggotaTim
 * Tanggung jawab: Menambah keanggotaan per satker pada definisi tim org-wide.
 * Satu transaksi: create + audit — dijamin port IKeanggotaanTimStore.
 * Tidak menutup keanggotaan tim lain (tidak ada pindah-tim / PRIMARY).
 *
 * Aturan:
 * - tim/pegawai non-deleted; pegawai harus AKTIF;
 * - unitKerjaId harus satker (jenisSatker NOT NULL) dan ∈ cakupan tim;
 * - jabatanPenugasanId ∈ slot M2M;
 * - pegawai di subtree satker yang dipilih;
 * - unique aktif (tim, satker, pegawai) — pre-check + P2002 → ConflictError.
 */

import { StatusPegawai } from "@/generated/prisma/enums";
import type { IKeanggotaanTimStore } from "@/core/repositories/IKeanggotaanTimStore";
import type { KeanggotaanTim } from "@/core/entities/KeanggotaanTim";
import {
  ConflictError,
  DomainError,
  NotFoundError,
  ValidationError,
} from "@/core/errors/domain-error";
import { err, ok, type Result } from "@/shared-kernel/result";
import type { LoadUnitSatkerGraph } from "@/core/use-cases/tim-kerja/GetTimKerja";
import { kumpulkanSubtreeUnit } from "@/shared/lib/kepala-scope";
import { naikkanKeSatker } from "@/shared/lib/satker-tim";
import { mapKeanggotaanToEntity } from "./keanggotaan-helpers";

export interface TambahkanAnggotaTimInput {
  timKerjaId: string;
  pegawaiId: string;
  unitKerjaId: string; // satker (jenisSatker NOT NULL)
  jabatanPenugasanId: string;
  tanggalEfektif: Date;
  keterangan?: string | null;
  actorId?: string | null;
}

export class TambahkanAnggotaTim {
  constructor(
    private readonly store: IKeanggotaanTimStore,
    private readonly loadUnitGraph: LoadUnitSatkerGraph
  ) {}

  async execute(
    input: TambahkanAnggotaTimInput
  ): Promise<Result<KeanggotaanTim, DomainError>> {
    const tim = await this.store.findTimUntukKeanggotaan(input.timKerjaId);
    if (!tim) return err(new NotFoundError("Tim tidak ditemukan"));

    const pegawai = await this.store.findPegawaiRingkas(input.pegawaiId);
    if (!pegawai) return err(new NotFoundError("Pegawai tidak ditemukan"));

    if (pegawai.status !== StatusPegawai.AKTIF) {
      return err(
        new ValidationError("Hanya pegawai aktif yang dapat ditambahkan ke tim")
      );
    }

    const unit = await this.store.findUnitSatker(input.unitKerjaId);
    if (!unit || unit.jenisSatker === null) {
      return err(new ValidationError("unitKerjaId harus satker"));
    }
    if (!tim.berlakuPadaJenisSatker.includes(unit.jenisSatker)) {
      return err(new ValidationError("Satker di luar cakupan tim"));
    }

    const slotIds = new Set(tim.slot.map((s) => s.jabatanPenugasanId));
    if (!slotIds.has(input.jabatanPenugasanId)) {
      return err(new ValidationError("Jabatan penugasan bukan slot tim ini"));
    }

    const units = await this.loadUnitGraph();
    const satker = naikkanKeSatker(units, input.unitKerjaId);
    if (!satker || satker.id !== input.unitKerjaId) {
      return err(new ValidationError("unitKerjaId harus satker"));
    }

    const subtree = new Set(kumpulkanSubtreeUnit(units, satker.id));
    subtree.add(satker.id);
    if (!subtree.has(pegawai.unitKerjaId)) {
      return err(
        new ValidationError("Pegawai tidak berada di subtree satker yang dipilih")
      );
    }

    const existing = await this.store.findKeanggotaanAktif(
      input.timKerjaId,
      input.unitKerjaId,
      input.pegawaiId
    );
    if (existing) {
      return err(new ConflictError("Pegawai sudah menjadi anggota tim ini"));
    }

    try {
      const created = await this.store.createDenganAudit(
        {
          timKerjaId: input.timKerjaId,
          unitKerjaId: input.unitKerjaId,
          pegawaiId: input.pegawaiId,
          jabatanPenugasanId: input.jabatanPenugasanId,
          sumber: "MANUAL",
          tglMulai: input.tanggalEfektif,
          keterangan: input.keterangan ?? null,
        },
        {
          action: "CREATE",
          actorId: input.actorId ?? null,
          before: null,
          after: {
            timKerjaId: input.timKerjaId,
            unitKerjaId: input.unitKerjaId,
            pegawaiId: input.pegawaiId,
            jabatanPenugasanId: input.jabatanPenugasanId,
            tglMulai: input.tanggalEfektif,
          },
          catatan: "Anggota ditambahkan ke tim",
        }
      );
      return ok(mapKeanggotaanToEntity(created));
    } catch (error) {
      if (error instanceof DomainError) return err(error);
      throw error;
    }
  }
}
