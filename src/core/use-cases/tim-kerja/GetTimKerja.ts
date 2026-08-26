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
import { kumpulkanSubtreeUnit } from "@/shared/lib/kepala-scope";

export interface GetTimKerjaInput {
  id: string;
  /** Tanggal acuan keberlakuan keanggotaan; default clock yang di-inject. */
  pada?: Date;
  /**
   * Scope unit kerja aktor (ruling P-2, direvisi): `null`/`undefined` = tanpa
   * batas (SUPER_ADMIN/ADMIN); `[]` = scope KEPALA kosong (semua tim di luar);
   * `[...]` = batasi ke subtree itu. Tim di luar scope → NotFoundError (bukan
   * 403, supaya keberadaan tim tidak bocor, spec §9.2). Route mengisi dari
   * `resolveUnitScopeForSession`.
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
 * Object-level scope: route mengisi `unitKerjaIds` dari
 * `resolveUnitScopeForSession`. Tim di luar subtree → NotFoundError (bukan
 * 403). Use case merangkai data tim, anggota berlaku pada tanggal acuan, dan
 * anomalinya (spec §5.3/§5.4/§9.2).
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

    // Object-level scope: bila aktor KEPALA-scoped dan tim di luar subtree →
    // NotFoundError (bukan 403, supaya keberadaan tim tidak bocor, spec §9.2).
    if (input.unitKerjaIds && !input.unitKerjaIds.includes(tim.unitKerjaId)) {
      return err(
        new NotFoundError(`Tim kerja dengan id "${input.id}" tidak ditemukan`),
      );
    }

    const [anggotaRows, units] = await Promise.all([
      this.keanggotaanRepo.findByTim(input.id, {
        pada: input.pada ?? this.clock(),
        termasukRiwayat: false,
      }),
      this.unitRepo.findAll({}),
    ]);

    // Subtree menyertakan unit root tim sendiri (kumpulkanSubtreeUnit);
    // unit soft-deleted dikeluarkan agar bentuk subtree konsisten dengan
    // resolveKepalaUnitScope.
    const subtree = new Set(
      kumpulkanSubtreeUnit(
        units.data
          .filter((unit) => unit.deletedAt === null)
          .map((unit) => ({ id: unit.id, parentId: unit.parentId })),
        tim.unitKerjaId,
      ),
    );

    const anggota: AnggotaTimDetail[] = [];
    for (const keanggotaan of anggotaRows) {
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
        anomali: ringkasAnomaliTim(
          keanggotaan,
          tim,
          {
            unitKerjaId: pegawai.unitKerjaId,
            status: pegawai.status,
            deletedAt: pegawai.deletedAt,
          },
          subtree,
        ),
      });
    }

    return ok({ tim, anggota });
  }
}
