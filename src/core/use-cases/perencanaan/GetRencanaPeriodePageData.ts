/**
 * Modul: GetRencanaPeriodePageData
 * Tanggung jawab: bundel data halaman rencana penugasan per periode —
 * rencana periode (repo), label formasi, opsi satker (scope-aware), baris
 * pegawai terpaginasi + total, opsi filter jabatan, opsi form (canWrite).
 *
 * Penggabungan scope KEPALA dengan filter satker ada di sini, bukan di
 * page: irisan kosong harus tetap kosong eksplisit — bukan tanpa batas.
 */

import type { DomainError } from "@/core/errors/domain-error";
import type { IPerencanaanPageQuery } from "@/core/repositories/IPerencanaanPageQuery";
import type { IOpsiPegawaiQuery } from "@/core/repositories/IOpsiPegawaiQuery";
import type { IRencanaPenugasanRepository } from "@/core/repositories/IRencanaPenugasanRepository";
import { RencanaPenugasan } from "@/core/entities/RencanaPenugasan";
import type { JenisRencana } from "@/generated/prisma/enums";
import { ok, type Result } from "@/shared-kernel/result";

export interface RencanaFormOptionsData {
  pegawai: { id: string; nama: string; nip: string }[];
  formasi: { id: string; nama: string; satker: string }[];
}

export interface GetRencanaPeriodePageDataResult {
  rencanaRows: RencanaPenugasan[];
  formasiLabels: { id: string; jabatanNama: string; satkerNama: string }[];
  satkerOptions: { id: string; nama: string }[];
  pegawaiRows: {
    id: string;
    namaLengkap: string;
    nip: string;
    jabatan: string;
    unitKerjaNama: string;
  }[];
  pegawaiTotal: number;
  jabatanOptions: string[];
  formOptions: RencanaFormOptionsData | null;
}

export interface GetRencanaPeriodePageDataInput {
  periodeId: string;
  /** Scope KEPALA (subtree). `null` = tanpa pembatasan (SUPER_ADMIN/ADMIN). */
  scopeSatkerIds: string[] | null;
  satkerIdFilter?: string;
  search?: string;
  jabatan?: string;
  jenisRencana?: JenisRencana;
  page: number;
  pageSize: number;
  includeFormOptions: boolean;
}

export class GetRencanaPeriodePageData {
  constructor(
    private readonly query: IPerencanaanPageQuery,
    private readonly opsiQuery: IOpsiPegawaiQuery,
    private readonly rencanaRepo: IRencanaPenugasanRepository
  ) {}

  async execute(
    input: GetRencanaPeriodePageDataInput
  ): Promise<Result<GetRencanaPeriodePageDataResult, DomainError>> {
    // Gabungkan scope KEPALA dengan pilihan satker di rail. Bila keduanya
    // ada dan tidak beririsan, hasil harus kosong eksplisit.
    const satkerIds =
      input.scopeSatkerIds !== null
        ? input.satkerIdFilter
          ? input.scopeSatkerIds.includes(input.satkerIdFilter)
            ? [input.satkerIdFilter]
            : []
          : input.scopeSatkerIds
        : input.satkerIdFilter
          ? [input.satkerIdFilter]
          : undefined;

    // ponytail: satu halaman untuk seluruh rencana periode ini — skala BPS
    // Kaltara kecil, sama seperti ProyeksiPerencanaan.
    const { data: rencanaRows } = await this.rencanaRepo.findAll({
      periodeId: input.periodeId,
      satkerIds,
      limit: 10_000,
    });

    // Filter Jenis Rencana menyaring baris pegawai lewat pegawaiId yang
    // punya rencana berjenis itu di periode ini. PEGAWAI_BARU tidak pernah
    // melekat ke pegawai — memilihnya otomatis mengosongkan baris pegawai.
    const idsByJenis = input.jenisRencana
      ? [
          ...new Set(
            rencanaRows
              .filter(
                (r) => r.jenis === input.jenisRencana && r.pegawaiId !== null
              )
              .map((r) => r.pegawaiId as string)
          ),
        ]
      : undefined;

    const formasiIds = [
      ...new Set(
        rencanaRows
          .map((r) => r.formasiJabatanId)
          .filter((v): v is string => v !== null)
      ),
    ];

    // Rencana terealisasi sudah tercermin di kondisi aktual — listing UI
    // tetap menampilkannya (ditandai), jadi tidak disaring di sini.
    const [formasiLabels, satkerOptions, pegawaiPage, jabatanOptions, formOptions] =
      await Promise.all([
        formasiIds.length
          ? this.query.findFormasiLabels(formasiIds)
          : Promise.resolve([]),
        input.scopeSatkerIds !== null
          ? this.query.findSatkerOptionsByIds(input.scopeSatkerIds)
          : this.opsiQuery.findSatker(),
        this.query.findPegawaiRencanaPage({
          ...(satkerIds && { satkerIds }),
          ...(input.jabatan && { jabatan: input.jabatan }),
          ...(idsByJenis && { ids: idsByJenis }),
          ...(input.search && { search: input.search }),
          skip: (input.page - 1) * input.pageSize,
          take: input.pageSize,
        }),
        this.query.listDistinctJabatan(
          input.scopeSatkerIds ?? undefined
        ),
        input.includeFormOptions
          ? Promise.all([
              this.query.listPegawaiAktifNip(),
              this.query.listFormasiAktifOptions(),
            ]).then(([pegawai, formasi]) => ({
              pegawai: pegawai.map((p) => ({
                id: p.id,
                nama: p.namaLengkap,
                nip: p.nip,
              })),
              formasi: formasi.map((f) => ({
                id: f.id,
                nama: f.jabatanNama,
                satker: f.satkerNama,
              })),
            }))
          : Promise.resolve(null),
      ]);

    return ok({
      rencanaRows,
      formasiLabels,
      satkerOptions,
      pegawaiRows: pegawaiPage.rows,
      pegawaiTotal: pegawaiPage.total,
      jabatanOptions,
      formOptions,
    });
  }
}
