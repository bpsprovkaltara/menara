/**
 * Modul: Core use-cases: AntreanBelumDitempatkan.ts
 * Tanggung jawab: Daftar kerja lintas satker — siapa yang belum punya
 *   penugasan, kenapa, dan di satker mana.
 *
 * Tanpa daftar ini, sisa yang tidak teresolusi saat pengisian awal katalog
 * tidak punya tempat untuk diselesaikan dan akan mengendap tanpa ada yang
 * merasa memilikinya.
 */

import type { DomainError } from "@/core/errors/domain-error";
import { ok, type Result } from "@/shared-kernel/result";
import { StatusPegawai } from "@/generated/prisma/enums";
import type { PrismaClient } from "@/generated/prisma/client";
import {
  classifyWorkforceSnapshot,
  type AlasanBelumTerpetakan,
} from "@/core/use-cases/abk/workforce-snapshot";

export interface BarisAntrean {
  pegawaiId: string;
  namaLengkap: string;
  nip: string;
  jabatanSumber: string;
  jabatanId: string | null;
  satkerId: string;
  satkerNama: string;
  alasan: AlasanBelumTerpetakan;
  /** Cacah kursi sejenis yang masih kosong di satkernya. */
  kursiKosong: number;
}

export interface AntreanResult {
  baris: BarisAntrean[];
  ringkasan: Record<AlasanBelumTerpetakan, number>;
}

export class AntreanBelumDitempatkan {
  constructor(private readonly prisma: PrismaClient) {}

  async execute(
    filter: { satkerIds?: string[] | null } = {},
    pada: Date = new Date()
  ): Promise<Result<AntreanResult, DomainError>> {
    // Scope kosong yang sah untuk role KEPALA: tidak ada satker yang boleh
    // dilihat, jadi hasilnya kosong — bukan query tanpa batas.
    if (filter.satkerIds !== undefined && filter.satkerIds?.length === 0) {
      return ok({
        baris: [],
        ringkasan: {
          ADA_KURSI_KOSONG: 0,
          TANPA_KURSI_KOSONG: 0,
          JABATAN_TIDAK_DIKENAL: 0,
        },
      });
    }

    const batasSatker = filter.satkerIds ?? undefined;
    const [pegawai, formasi, penugasan] = await Promise.all([
      this.prisma.pegawai.findMany({
        where: {
          status: StatusPegawai.AKTIF,
          deletedAt: null,
          ...(batasSatker ? { unitKerjaId: { in: batasSatker } } : {}),
        },
        select: {
          id: true,
          namaLengkap: true,
          nip: true,
          jabatan: true,
          jabatanId: true,
          statusKepegawaian: true,
          unitKerjaId: true,
          unitKerja: { select: { name: true } },
        },
        orderBy: [{ unitKerja: { kodeBps: "asc" } }, { namaLengkap: "asc" }],
      }),
      this.prisma.formasiJabatan.findMany({
        where: {
          deletedAt: null,
          ...(batasSatker ? { satkerId: { in: batasSatker } } : {}),
        },
        select: { id: true, satkerId: true, jabatanId: true },
      }),
      this.prisma.penugasanJabatan.findMany({
        select: {
          id: true,
          pegawaiId: true,
          formasiJabatanId: true,
          tglMulai: true,
          tglSelesai: true,
        },
      }),
    ]);

    // Klasifikasi memakai ulang `classifyWorkforceSnapshot`, bukan aturan
    // sendiri. Tanpa itu halaman ini akan menampilkan orang yang sengaja
    // dikecualikan permukaan lain — pegawai tugas belajar, misalnya, punya
    // keranjangnya sendiri di peta jabatan dan pohon unit kerja, dan
    // memunculkannya di sini sebagai "belum ditempatkan" membuat dua halaman
    // berselisih soal orang yang sama.
    const snapshot = classifyWorkforceSnapshot({
      tanggalAcuan: pada,
      formasi,
      pegawai: pegawai.map((row) => ({
        id: row.id,
        unitKerjaId: row.unitKerjaId,
        status: StatusPegawai.AKTIF,
        statusKepegawaian: row.statusKepegawaian,
        deletedAt: null,
        jabatanId: row.jabatanId,
      })),
      penugasan,
    });

    const terisi = new Set(
      penugasan
        .filter((row) => row.tglSelesai === null)
        .map((row) => row.formasiJabatanId)
    );
    const kosongPerKunci = new Map<string, number>();
    for (const row of formasi) {
      if (terisi.has(row.id)) continue;
      const kunci = `${row.satkerId}:${row.jabatanId}`;
      kosongPerKunci.set(kunci, (kosongPerKunci.get(kunci) ?? 0) + 1);
    }

    const ringkasan: Record<AlasanBelumTerpetakan, number> = {
      ADA_KURSI_KOSONG: 0,
      TANPA_KURSI_KOSONG: 0,
      JABATAN_TIDAK_DIKENAL: 0,
    };

    const baris: BarisAntrean[] = [];
    for (const row of pegawai) {
      const klasifikasi = snapshot.byEmployeeId[row.id];
      if (klasifikasi?.bucket !== "belumTerpetakan") continue;
      const alasan = klasifikasi.alasanBelumTerpetakan ?? "JABATAN_TIDAK_DIKENAL";
      ringkasan[alasan] += 1;
      baris.push({
        pegawaiId: row.id,
        namaLengkap: row.namaLengkap,
        nip: row.nip,
        jabatanSumber: row.jabatan,
        jabatanId: row.jabatanId,
        satkerId: row.unitKerjaId,
        satkerNama: row.unitKerja.name,
        alasan,
        kursiKosong: row.jabatanId
          ? (kosongPerKunci.get(`${row.unitKerjaId}:${row.jabatanId}`) ?? 0)
          : 0,
      });
    }

    return ok({ baris, ringkasan });
  }
}
