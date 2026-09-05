/**
 * Modul: GetFormasiDetailPageData
 * Tanggung jawab: bundel data halaman detail formasi — header, kebutuhan
 * per tahun (dengan "existing aktual" hasil classifyWorkforceSnapshot,
 * rumus yang sama dengan Peta Jabatan), penugasan terpaginasi, opsi edit.
 * Logika klasifikasi dipindah dari page: itu aturan domain, bukan presentasi.
 */

import type { DomainError } from "@/core/errors/domain-error";
import type {
  IPerencanaanPageQuery,
  FormasiHeaderRow,
  JabatanKatalogRow,
  KebutuhanTahunRow,
  PenugasanFormasiRow,
} from "@/core/repositories/IPerencanaanPageQuery";
import { ok, type Result } from "@/shared-kernel/result";
import {
  classifyWorkforceSnapshot,
  referenceDateForYear,
} from "@/core/use-cases/abk/workforce-snapshot";

export interface KebutuhanTahunView extends KebutuhanTahunRow {
  /** Pegawai aktif efektif tahun itu di formasi ini (rumus Peta Jabatan). */
  existingAktual: number;
}

export interface GetFormasiDetailPageDataResult {
  formasi: FormasiHeaderRow | null;
  kebutuhan: KebutuhanTahunView[];
  totalKebutuhan: number;
  penugasan: PenugasanFormasiRow[];
  totalPenugasan: number;
  jabatanKatalog: JabatanKatalogRow[];
}

export interface GetFormasiDetailPageDataInput {
  formasiId: string;
  kebutuhanSkip: number;
  kebutuhanTake: number;
  penugasanSkip: number;
  penugasanTake: number;
}

export class GetFormasiDetailPageData {
  constructor(private readonly query: IPerencanaanPageQuery) {}

  async execute(
    input: GetFormasiDetailPageDataInput
  ): Promise<Result<GetFormasiDetailPageDataResult, DomainError>> {
    const [formasi, kebutuhanPage, penugasanPage, penugasanAktual, jabatanKatalog] =
      await Promise.all([
        this.query.findFormasiHeader(input.formasiId),
        this.query.findKebutuhanPaged(
          input.formasiId,
          input.kebutuhanSkip,
          input.kebutuhanTake
        ),
        this.query.findPenugasanPaged(
          input.formasiId,
          input.penugasanSkip,
          input.penugasanTake
        ),
        this.query.findPenugasanAktual(input.formasiId),
        this.query.listJabatanKatalogAktif(),
      ]);

    // Rumus "Existing Aktual" — hanya pegawai terpetakan valid (aktif,
    // bukan tugas belajar, status lengkap, penugasan tunggal, satker cocok)
    // yang dihitung; penugasan pegawai terkait dimuat penuh supaya deteksi
    // konflik multi-penugasan bekerja.
    const formasiTerkaits = new Map(
      penugasanAktual.map((row) => [row.formasiJabatan.id, row.formasiJabatan])
    );
    const pegawaiTerkaits = new Map(
      penugasanAktual.map((row) => [row.pegawai.id, row.pegawai])
    );
    const now = new Date();
    const kebutuhan: KebutuhanTahunView[] = kebutuhanPage.rows.map((k) => {
      const workforce = classifyWorkforceSnapshot({
        tanggalAcuan: referenceDateForYear(k.tahun, now),
        formasi: [...formasiTerkaits.values()].map((f) => ({
          id: f.id,
          satkerId: f.satkerId,
        })),
        pegawai: [...pegawaiTerkaits.values()].map((p) => ({
          id: p.id,
          unitKerjaId: p.unitKerjaId,
          status: p.status,
          statusKepegawaian: p.statusKepegawaian,
          deletedAt: p.deletedAt,
        })),
        penugasan: penugasanAktual.map((row) => ({
          id: row.id,
          pegawaiId: row.pegawaiId,
          formasiJabatanId: row.formasiJabatanId,
          tglMulai: row.tglMulai,
          tglSelesai: row.tglSelesai,
        })),
      });
      const existingAktual = Object.values(workforce.byEmployeeId).filter(
        (row) =>
          row.bucket === "terpetakan" && row.formasiJabatanId === input.formasiId
      ).length;
      return { ...k, existingAktual };
    });

    return ok({
      formasi,
      kebutuhan,
      totalKebutuhan: kebutuhanPage.total,
      penugasan: penugasanPage.rows,
      totalPenugasan: penugasanPage.total,
      jabatanKatalog,
    });
  }
}
