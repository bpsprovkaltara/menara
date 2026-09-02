import { ITimKerjaRepository } from "@/core/repositories/ITimKerjaRepository";
import { IKeanggotaanTimRepository } from "@/core/repositories/IKeanggotaanTimRepository";
import { IPegawaiRepository } from "@/core/repositories/IPegawaiRepository";
import { IUnitKerjaRepository } from "@/core/repositories/IUnitKerjaRepository";
import { TimKerja } from "@/core/entities/TimKerja";
import { KeanggotaanTim } from "@/core/entities/KeanggotaanTim";
import type { StatusPegawai } from "@/generated/prisma/client";
import { NotFoundError } from "@/core/errors/domain-error";
import type { DomainError } from "@/core/errors/domain-error";
import { err, ok, type Result } from "@/shared-kernel/result";
import { ringkasAnomaliTim, type AnomaliTim } from "@/shared/lib/anomali-tim";
import { jenisSatkerDariUnitIds } from "@/shared/lib/satker-tim";
import { kumpulkanSubtreeUnit } from "@/shared/lib/kepala-scope";

export interface GetTimKerjaInput {
  id: string;
  /** Tanggal acuan keberlakuan keanggotaan; default clock yang di-inject. */
  pada?: Date;
  /**
   * Scope unit kerja aktor: `null`/`undefined` = tanpa batas
   * (SUPER_ADMIN/ADMIN); `[]` = scope KEPALA kosong → NotFoundError;
   * `[...]` = irisan `jenisSatkerDariUnitIds` dengan cakupan tim, lalu saring
   * anggota ke subtree itu. Tim di luar cakupan → NotFoundError (bukan 403,
   * spec §9.2). Route mengisi dari `resolveUnitScopeForSession`.
   */
  unitKerjaIds?: string[] | null;
}

export interface PegawaiRingkasTim {
  id: string;
  nama: string;
  nip: string;
  jabatan: string;
  unitKerjaId: string;
  status: StatusPegawai;
  deletedAt: Date | null;
}

export interface AnggotaTimDetail {
  keanggotaan: KeanggotaanTim;
  /** `null` bila baris pegawai tidak ditemukan — dilaporkan sebagai PEGAWAI_DIHAPUS. */
  pegawai: PegawaiRingkasTim | null;
  anomali: AnomaliTim[];
}

export interface GetTimKerjaOutput {
  tim: TimKerja;
  anggota: AnggotaTimDetail[];
}

/**
 * Object-level scope org-wide: irisan jenis satker, bukan `TimKerja.unitKerjaId`.
 * Anomali hanya status/soft-delete pegawai — tanpa LUAR_SATKER.
 */
export class GetTimKerja {
  constructor(
    private readonly timRepo: ITimKerjaRepository,
    private readonly keanggotaanRepo: IKeanggotaanTimRepository,
    private readonly pegawaiRepo: IPegawaiRepository,
    private readonly unitRepo: IUnitKerjaRepository,
    private readonly clock: () => Date = () => new Date(),
  ) {}

  async execute(
    input: GetTimKerjaInput,
  ): Promise<Result<GetTimKerjaOutput, DomainError>> {
    const tim = await this.timRepo.findById(input.id);
    if (!tim) {
      return err(
        new NotFoundError(`Tim kerja dengan id "${input.id}" tidak ditemukan`),
      );
    }

    let allowedUnitIds: Set<string> | null = null;

    if (Array.isArray(input.unitKerjaIds)) {
      if (input.unitKerjaIds.length === 0) {
        return err(
          new NotFoundError(`Tim kerja dengan id "${input.id}" tidak ditemukan`),
        );
      }

      const units = await this.unitRepo.findAll({});
      const activeUnits = units.data.filter((unit) => unit.deletedAt === null);
      const nodes = activeUnits.map((unit) => ({
        id: unit.id,
        parentId: unit.parentId,
        jenisSatker: unit.jenisSatker,
      }));

      const jenisSet = jenisSatkerDariUnitIds(nodes, input.unitKerjaIds);
      const irisan = tim.berlakuPadaJenisSatker.some((jenis) => jenisSet.has(jenis));
      if (!irisan) {
        return err(
          new NotFoundError(`Tim kerja dengan id "${input.id}" tidak ditemukan`),
        );
      }

      allowedUnitIds = new Set<string>();
      for (const rootId of input.unitKerjaIds) {
        for (const id of kumpulkanSubtreeUnit(nodes, rootId)) {
          allowedUnitIds.add(id);
        }
      }
    }

    const anggotaRows = await this.keanggotaanRepo.findByTim(input.id, {
      pada: input.pada ?? this.clock(),
      termasukRiwayat: false,
    });

    const scopeFilter = allowedUnitIds;
    const scopedRows =
      scopeFilter === null
        ? anggotaRows
        : anggotaRows.filter((row) => scopeFilter.has(row.unitKerjaId));

    const anggota: AnggotaTimDetail[] = [];
    for (const keanggotaan of scopedRows) {
      const pegawai = await this.pegawaiRepo.findById(keanggotaan.pegawaiId);
      if (!pegawai) {
        anggota.push({
          keanggotaan,
          pegawai: null,
          anomali: [{ kode: "PEGAWAI_DIHAPUS" }],
        });
        continue;
      }

      anggota.push({
        keanggotaan,
        pegawai: {
          id: pegawai.id,
          nama: pegawai.namaLengkap,
          nip: pegawai.nip,
          jabatan: pegawai.jabatan,
          unitKerjaId: pegawai.unitKerjaId,
          status: pegawai.status,
          deletedAt: pegawai.deletedAt,
        },
        anomali: ringkasAnomaliTim({
          status: pegawai.status,
          deletedAt: pegawai.deletedAt,
        }),
      });
    }

    return ok({ tim, anggota });
  }
}
