/**
 * Menanam data uji sintetis untuk screenshot halaman ringkasan
 * (`e2e/ringkasan-screenshot.spec.ts`): pegawai fiktif dengan PAK yang
 * mencapai batas atas di bulan berbeda (grafik distribusi Kenaikan Pangkat),
 * penilaian mutasi dengan skor beragam (top-10 dan sebaran skor), serta
 * kebutuhan ABK di satker lain (selisih per satker). Hanya untuk DB uji yang
 * dibuat `siapkan-db.ts` saat `E2E_SCREENSHOTS=1`; nama dan NIP fiktif.
 */
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import {
  BasisAngkaKredit,
  JenisJabatan,
  StatusKepegawaian,
  StatusPengisian,
  SumberDataPak,
} from "../src/generated/prisma/enums";

const TAHUN_PAK = 2025;
const TARGET_AK = 100;
/** Koefisien 12/tahun → 1 AK per bulan dengan predikat Baik (pengali 1). */
const KOEFISIEN = 12;

/**
 * [nama, kode satker, jabatan, bulan capai batas atas (0 = sudah memenuhi,
 * 13+ = di luar tahun), skor mutasi]. Nama fiktif.
 */
const PEGAWAI: [string, string, string, number, number][] = [
  ["Andika Pratama", "6502", "Statistisi Ahli Pertama", 2, 28],
  ["Bunga Lestari", "6502", "Statistisi Ahli Pertama", 3, 26],
  ["Cahyo Nugroho", "6503", "Pranata Komputer Ahli Pertama", 3, 24],
  ["Dewi Anggraini", "6503", "Statistisi Ahli Muda", 5, 22],
  ["Eko Saputra", "6504", "Statistisi Ahli Pertama", 6, 21],
  ["Fitri Handayani", "6504", "Pranata Komputer Ahli Pertama", 6, 19],
  ["Gilang Ramadhan", "6504", "Statistisi Ahli Muda", 6, 18],
  ["Hana Puspita", "6571", "Statistisi Ahli Pertama", 7, 17],
  ["Irfan Maulana", "6571", "Pranata Komputer Ahli Muda", 9, 16],
  ["Jihan Safitri", "6571", "Statistisi Ahli Pertama", 10, 15],
  ["Kurniawan Hadi", "6502", "Statistisi Ahli Muda", 11, 14],
  ["Lina Marlina", "6503", "Statistisi Ahli Pertama", 12, 12],
  ["Muhammad Fajar", "6504", "Pranata Komputer Ahli Pertama", 0, 11],
  ["Nur Aisyah", "6571", "Statistisi Ahli Pertama", 0, 9],
  ["Oki Firmansyah", "6502", "Statistisi Ahli Pertama", 15, 8],
  ["Putri Ramadhani", "6503", "Pranata Komputer Ahli Pertama", 18, 6],
];

/** Kebutuhan sintetis per satker (formasi Statistisi Ahli Pertama), 2025–2027. */
const KEBUTUHAN: [string, number][] = [
  ["6502", 6],
  ["6503", 3],
  ["6504", 4],
  ["6571", 5],
];

export async function tanamRingkasan(databaseUrl: string): Promise<void> {
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: databaseUrl }) });
  try {
    const [satker, jabatan, golongan] = await Promise.all([
      prisma.unitKerja.findMany({ where: { deletedAt: null }, select: { id: true, kodeBps: true } }),
      prisma.jabatan.findMany({ select: { id: true, nama: true, jenjangJabatanId: true, jenjangJabatan: { select: { nama: true } } } }),
      prisma.golongan.findMany({ where: { jenis: "PNS" }, select: { id: true, kode: true } }),
    ]);
    const satkerId = (kode: string) => {
      const s = satker.find((x) => x.kodeBps === kode);
      if (!s) throw new Error(`satker ${kode} tidak ada di referensi`);
      return s.id;
    };
    const jabatanRef = (nama: string) => {
      const j = jabatan.find((x) => x.nama === nama);
      if (!j) throw new Error(`jabatan ${nama} tidak ada di referensi`);
      return j;
    };
    const golonganRef = (kode: string) => {
      const g = golongan.find((x) => x.kode === kode);
      if (!g) throw new Error(`golongan ${kode} tidak ada di referensi`);
      return g;
    };

    // Formasi dulu, supaya pegawai Statistisi Ahli Pertama bisa dipetakan ke kursinya.
    const statistisi = jabatanRef("Statistisi Ahli Pertama");
    const formasiStatistisi = new Map<string, string>();
    for (const [kode, kebutuhan] of KEBUTUHAN) {
      const formasi = await prisma.formasiJabatan.create({
        data: { satkerId: satkerId(kode), jabatanId: statistisi.id },
      });
      formasiStatistisi.set(kode, formasi.id);
      for (const tahun of [2025, 2026, 2027]) {
        await prisma.kebutuhanPegawai.create({
          data: {
            formasiJabatanId: formasi.id,
            tahun,
            kebutuhan,
            ...(statistisi.jenjangJabatanId
              ? { detail: { create: { jenjangJabatanId: statistisi.jenjangJabatanId, jumlah: kebutuhan } } }
              : {}),
          },
        });
      }
    }

    for (const [i, [nama, kode, namaJabatan, bulan, skor]] of PEGAWAI.entries()) {
      const no = String(i + 1).padStart(2, "0");
      const id = `e2e-rk-${no}`;
      const nip = `1999010120200110${no}`;
      const j = jabatanRef(namaJabatan);
      const g = golonganRef(namaJabatan.includes("Muda") ? "III/c" : "III/b");
      await prisma.pegawai.create({
        data: {
          id,
          nip,
          namaLengkap: nama,
          email: `rk.${no}@uji.menara.dev`,
          unitKerjaId: satkerId(kode),
          jabatan: namaJabatan,
          jabatanId: j.id,
          jenisJabatan: JenisJabatan.FUNGSIONAL,
          statusKepegawaian: StatusKepegawaian.PNS,
          jenjangJabatanId: j.jenjangJabatanId,
          golongan: g.kode,
          golonganId: g.id,
          tanggalMasuk: new Date("2020-01-01T00:00:00Z"),
        },
      });

      // Statistisi Ahli Pertama mengisi kursi formasi di satkernya (terpetakan);
      // jabatan lain tetap tersedia tetapi belum terpetakan.
      const formasiId = formasiStatistisi.get(kode);
      if (namaJabatan === "Statistisi Ahli Pertama" && formasiId) {
        await prisma.penugasanJabatan.create({
          data: {
            formasiJabatanId: formasiId,
            pegawaiId: id,
            statusPengisian: StatusPengisian.DEFINITIF,
            tglMulai: new Date("2024-01-01T00:00:00Z"),
          },
        });
      }

      // Sisa AK menuju batas atas: tercapai tepat di bulan `bulan` tahun berikutnya.
      const nilaiAk = bulan === 0 ? TARGET_AK + 2 : TARGET_AK - bulan + 0.5;
      const akhir = new Date(Date.UTC(TAHUN_PAK, 11, 31));
      await prisma.penetapanPak.create({
        data: {
          pegawaiId: id,
          golonganId: g.id,
          jenjangJabatanId: j.jenjangJabatanId,
          tanggalPak: akhir,
          periodeAkhir: akhir,
          nilaiPakLama: nilaiAk,
          nilaiAkIntegrasi: 0,
          nilaiAkKumulatif: nilaiAk,
          targetAkSnapshot: TARGET_AK,
          koefisienTahunanSnapshot: KOEFISIEN,
          basisAk: BasisAngkaKredit.ABSOLUT,
          sumberData: SumberDataPak.LEGACY,
          pegawaiNipSnapshot: nip,
          pegawaiNamaSnapshot: nama,
          golonganKodeSnapshot: g.kode,
          jenjangNamaSnapshot: j.jenjangJabatan?.nama ?? null,
          bahanDinilai: "PAK sintetis untuk screenshot",
        },
      });

      await prisma.penilaianMutasi.create({
        data: { pegawaiId: id, periode: "2026-S1", totalPoin: skor, jenisMutasi: "Antar Satker Dalam Provinsi" },
      });
    }

  } finally {
    await prisma.$disconnect();
  }
}
