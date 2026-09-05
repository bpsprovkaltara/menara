/**
 * Modul: Core use-cases: PapanPenempatan.ts
 * Tanggung jawab: Satu layar penempatan per satker — seluruh kursi beserta
 *   pengisinya, plus pegawai satker itu yang belum ditempatkan — dan penerapan
 *   penempatan banyak orang sekaligus dalam satu transaksi.
 *
 * Ini yang menggantikan kolom "Definitif" di workbook ABK. Keunggulan Excel
 * bukan rumusnya, tapi satu layar penuh yang bisa diisi sekaligus; selama
 * penempatan hanya bisa satu-satu lewat form per formasi, orang akan kembali
 * ke Excel.
 */

import { ConflictError, NotFoundError } from "@/core/errors/domain-error";
import type { DomainError } from "@/core/errors/domain-error";
import { err, ok, type Result } from "@/shared-kernel/result";
import { StatusPegawai, StatusPengisian } from "@/generated/prisma/enums";
import type { IPenugasanJabatanQuery } from "@/core/repositories/IPenugasanJabatanQuery";
import type { IPenugasanJabatanStore } from "@/core/repositories/IPenugasanJabatanStore";
import { effectiveOnDate } from "@/core/use-cases/abk/workforce-snapshot";

export interface KursiPapan {
  formasiJabatanId: string;
  jabatanId: string;
  namaJabatan: string;
  kebutuhan: number;
  pengisi: Array<{
    penugasanId: string;
    pegawaiId: string;
    namaLengkap: string;
    statusPengisian: StatusPengisian;
  }>;
}

export interface KandidatPapan {
  pegawaiId: string;
  namaLengkap: string;
  nip: string;
  jabatanSumber: string;
  jabatanId: string | null;
  /** Kursi yang jabatannya sama persis — kandidat utama, bukan tebakan nama. */
  formasiCocok: string[];
}

export interface PapanPenempatanResult {
  satker: { id: string; nama: string; kode: string | null };
  tahun: number;
  kursi: KursiPapan[];
  belumDitempatkan: KandidatPapan[];
}

export class PapanPenempatan {
  constructor(private readonly query: IPenugasanJabatanQuery) {}

  async execute(
    satkerId: string,
    tahun: number,
    pada: Date = new Date()
  ): Promise<Result<PapanPenempatanResult, DomainError>> {
    const satker = await this.query.findSatkerPapan(satkerId);
    if (!satker) {
      return err(new NotFoundError(`Unit kerja "${satkerId}" tidak ditemukan.`));
    }

    const [kursiRows, pegawai] = await Promise.all([
      this.query.findKursiPapan(satkerId, tahun),
      this.query.findKandidatPapan(satkerId),
    ]);

    const kursi: KursiPapan[] = kursiRows.map((row) => ({
      formasiJabatanId: row.formasiJabatanId,
      jabatanId: row.jabatanId,
      namaJabatan: row.jabatanNama,
      kebutuhan: row.kebutuhanTahun,
      pengisi: row.pengisi
        .filter((item) => effectiveOnDate(item, pada))
        .map((item) => ({
          penugasanId: item.penugasanId,
          pegawaiId: item.pegawaiId,
          namaLengkap: item.namaLengkap,
          statusPengisian: item.statusPengisian,
        })),
    }));

    // Kandidat utama lewat join `jabatanId` — bukan skor kemiripan nama.
    const formasiByJabatan = new Map<string, string[]>();
    for (const row of kursi) {
      const daftar = formasiByJabatan.get(row.jabatanId) ?? [];
      daftar.push(row.formasiJabatanId);
      formasiByJabatan.set(row.jabatanId, daftar);
    }

    return ok({
      satker: { id: satker.id, nama: satker.name, kode: satker.kodeBps },
      tahun,
      kursi,
      belumDitempatkan: pegawai.map((row) => ({
        pegawaiId: row.id,
        namaLengkap: row.namaLengkap,
        nip: row.nip,
        jabatanSumber: row.jabatan,
        jabatanId: row.jabatanId,
        formasiCocok: row.jabatanId
          ? (formasiByJabatan.get(row.jabatanId) ?? [])
          : [],
      })),
    });
  }
}

export interface PenempatanMassalInput {
  satkerId: string;
  baris: Array<{
    pegawaiId: string;
    formasiJabatanId: string;
    statusPengisian: StatusPengisian;
    tglMulai: Date | null;
  }>;
}

/**
 * Menempatkan banyak pegawai sekaligus. Seluruh batch batal bila satu baris
 * gagal — separuh tersimpan lebih buruk daripada tidak tersimpan sama sekali,
 * karena operator tidak punya cara tahu bagian mana yang sudah masuk.
 */
export class TempatkanPegawaiMassal {
  constructor(private readonly store: IPenugasanJabatanStore) {}

  async execute(
    input: PenempatanMassalInput
  ): Promise<Result<{ dibuat: number }, DomainError>> {
    if (input.baris.length === 0) return ok({ dibuat: 0 });

    const pegawaiIds = [...new Set(input.baris.map((row) => row.pegawaiId))];
    if (pegawaiIds.length !== input.baris.length) {
      return err(
        new ConflictError(
          "Ada pegawai yang muncul lebih dari sekali dalam satu penempatan."
        )
      );
    }

    const formasiIds = [...new Set(input.baris.map((row) => row.formasiJabatanId))];

    // Baca, validasi, dan tulis dalam satu transaksi Serializable —
    // dijamin port. Memvalidasi di luar transaksi membuka write skew: dua
    // penempatan bersamaan untuk pegawai yang sama sama-sama lolos cek
    // "sudah punya penugasan aktif", lalu keduanya menulis. Tidak ada unique
    // constraint di `penugasan_jabatan` yang menahannya, dan RepeatableRead
    // pun tidak — Postgres hanya menolak write skew pada isolasi Serializable.
    //
    // Validasi yang gagal keluar sebelum satu pun `create`, jadi transaksi
    // yang di-commit saat itu memang kosong.
    return this.store.withSerializableTx(
      async (tx): Promise<Result<{ dibuat: number }, DomainError>> => {
        const [pegawai, formasi] = await Promise.all([
          tx.findPegawaiUntukPenempatan(pegawaiIds),
          tx.findFormasiUntukPenempatan(formasiIds),
        ]);

        const pegawaiById = new Map(pegawai.map((row) => [row.id, row]));
        const formasiById = new Map(formasi.map((row) => [row.id, row]));

        for (const row of input.baris) {
          const orang = pegawaiById.get(row.pegawaiId);
          if (!orang) {
            return err(
              new NotFoundError(`Pegawai "${row.pegawaiId}" tidak ditemukan.`)
            );
          }
          if (orang.status !== StatusPegawai.AKTIF) {
            return err(
              new ConflictError(`${orang.namaLengkap} berstatus bukan aktif.`)
            );
          }
          if (orang.unitKerjaId !== input.satkerId) {
            return err(
              new ConflictError(
                `${orang.namaLengkap} bukan pegawai satker ini; pindahkan datanya lebih dulu.`
              )
            );
          }
          if (orang.penugasanAktifIds.length > 0) {
            return err(
              new ConflictError(
                `${orang.namaLengkap} sudah punya penugasan aktif — tutup dulu penugasan lamanya.`
              )
            );
          }

          const kursi = formasiById.get(row.formasiJabatanId);
          if (!kursi) {
            return err(
              new NotFoundError(`Formasi "${row.formasiJabatanId}" tidak ditemukan.`)
            );
          }
          if (kursi.satkerId !== input.satkerId) {
            return err(
              new ConflictError(
                `Formasi "${kursi.jabatanNama}" bukan milik satker ini.`
              )
            );
          }
        }

        let dibuat = 0;
        for (const row of input.baris) {
          await tx.createPenugasan({
            pegawaiId: row.pegawaiId,
            formasiJabatanId: row.formasiJabatanId,
            statusPengisian: row.statusPengisian,
            tglMulai: row.tglMulai,
          });
          dibuat += 1;
        }

        return ok({ dibuat });
      }
    );
  }
}
