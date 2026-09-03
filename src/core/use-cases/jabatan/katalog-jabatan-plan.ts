/**
 * Modul: Core use-cases: katalog-jabatan-plan.ts
 * Tanggung jawab: Menyusun rencana pengisian katalog `Jabatan` + `JabatanAlias`
 *   dan penautan `FormasiJabatan`/`Pegawai` ke katalog itu, murni dari data
 *   yang disodorkan pemanggil. Tidak menyentuh Prisma; skrip backfill yang
 *   menerapkannya dalam satu transaksi.
 *
 * Aturan yang tidak boleh dilanggar: nilai yang tidak teresolusi DILAPORKAN,
 * bukan ditebak, dan tidak pernah memicu pembuatan baris katalog baru. Nama
 * jabatan yang belum dikenal adalah tanda katalog belum lengkap — keputusan
 * manusia, bukan tambalan otomatis.
 */

import {
  deriveJenisJabatan,
  deriveJenjang,
  deriveKepalaSatker,
  deriveRumpunJabatan,
  kandidatNamaJabatan,
  normalisasiAlias,
} from "@/shared/utils/jabatan";
import type { JenisJabatan } from "@/generated/prisma/enums";

export type SumberAlias = "ABK" | "SIMPEG";

export interface KatalogJabatanInput {
  /** Nama formasi kanonis dari workbook ABK — sumber awal isi katalog. */
  namaKanonis: string[];
  /** Referensi jenjang dari database; nama harus persis `JenjangJabatan.nama`. */
  jenjang: Array<{ id: string; nama: string }>;
  jabatanTerdaftar: Array<{ id: string; nama: string; rumpun?: string }>;
  aliasTerdaftar: Array<{ alias: string }>;
  formasi: Array<{ id: string; namaJabatan: string; jabatanId: string | null }>;
  pegawai: Array<{ id: string; jabatan: string; jabatanId: string | null }>;
}

export interface JabatanBaru {
  nama: string;
  rumpun: string;
  jenisJabatan: JenisJabatan;
  jenjangJabatanId: string | null;
  kepalaSatker: boolean;
}

export interface AliasBaru {
  alias: string;
  /** Katalog dirujuk lewat nama, bukan id — barisnya bisa saja belum ada. */
  namaJabatan: string;
  sumber: SumberAlias;
}

export interface TautanBaru {
  id: string;
  namaJabatan: string;
}

export interface KatalogJabatanPlan {
  jabatanBaru: JabatanBaru[];
  /** Baris katalog yang rumpunnya belum sesuai penurunan terbaru. */
  rumpunDiperbaiki: Array<{ nama: string; rumpun: string }>;
  aliasBaru: AliasBaru[];
  formasiTautan: TautanBaru[];
  pegawaiTautan: TautanBaru[];
  /** Formasi tanpa padanan katalog — blocker, bukan sekadar catatan. */
  formasiTakTeresolusi: Array<{ id: string; namaJabatan: string }>;
  /**
   * Yang tidak teresolusi, dikelompokkan beserta cacahnya. `nilai` sengaja
   * memakai bentuk yang bisa langsung ditindaklanjuti: nama kanonis untuk yang
   * tinggal ditambahkan ke katalog, teks mentah untuk yang memang bukan nama
   * jabatan.
   */
  pegawaiTakTeresolusi: Array<{ nilai: string; jumlah: number; sebab: SebabTakTeresolusi }>;
}

export type SebabTakTeresolusi =
  /** Teksnya memang bukan nama jabatan — "Staf …", "Fungsional Umum …". */
  | "BUKAN_NAMA_JABATAN"
  /** Nama yang sah tapi belum ada di katalog maupun alias. */
  | "BELUM_ADA_DI_KATALOG";

function urutkan<T>(rows: T[], kunci: (row: T) => string): T[] {
  return [...rows].sort((kiri, kanan) =>
    kunci(kiri).localeCompare(kunci(kanan), "id-ID")
  );
}

export function buildKatalogJabatanPlan(
  input: KatalogJabatanInput
): KatalogJabatanPlan {
  const jenjangByNama = new Map(input.jenjang.map((row) => [row.nama, row.id]));
  const namaTerdaftar = new Set(input.jabatanTerdaftar.map((row) => row.nama));
  const aliasTerdaftar = new Set(input.aliasTerdaftar.map((row) => row.alias));

  // 1. Isi katalog dari nama kanonis yang belum ada.
  //
  // Nama yang sudah punya alias DILEWATI, bukan dibuatkan baris baru. Tanpa
  // ini, mengoreksi nama kanonis (mis. ejaan workbook "Analis Pengelola
  // Keuangan APBN" diperbaiki jadi ejaan resmi "Analis Pengelolaan Keuangan
  // APBN") membuat impor berikutnya menghidupkan lagi ejaan lama sebagai
  // jabatan terpisah — dua baris katalog untuk satu jabatan yang sama.
  const jabatanBaru: JabatanBaru[] = [];
  const namaKatalog = new Set(namaTerdaftar);
  for (const mentah of input.namaKanonis) {
    const nama = kandidatNamaJabatan(mentah);
    if (nama === null || namaKatalog.has(nama)) continue;
    if (aliasTerdaftar.has(normalisasiAlias(mentah))) continue;
    const jenjang = deriveJenjang(nama);
    jabatanBaru.push({
      nama,
      rumpun: deriveRumpunJabatan(nama),
      jenisJabatan: deriveJenisJabatan(nama),
      jenjangJabatanId: jenjang ? (jenjangByNama.get(jenjang) ?? null) : null,
      kepalaSatker: deriveKepalaSatker(nama),
    });
    namaKatalog.add(nama);
  }

  // 2. Alias. Tiap nama katalog beralias dirinya sendiri supaya resolusi
  //    selalu lewat satu jalur yang sama.
  const aliasBaru: AliasBaru[] = [];
  const aliasKeNama = new Map<string, string>();
  for (const row of input.aliasTerdaftar) aliasKeNama.set(row.alias, "");
  const catatAlias = (mentah: string, nama: string, sumber: SumberAlias) => {
    const kunci = normalisasiAlias(mentah);
    if (!kunci) return;
    aliasKeNama.set(kunci, nama);
    if (aliasTerdaftar.has(kunci)) return;
    if (aliasBaru.some((row) => row.alias === kunci)) return;
    aliasBaru.push({ alias: kunci, namaJabatan: nama, sumber });
  };
  for (const nama of namaKatalog) catatAlias(nama, nama, "ABK");
  for (const row of input.formasi) {
    const nama = kandidatNamaJabatan(row.namaJabatan);
    if (nama !== null && namaKatalog.has(nama)) {
      catatAlias(row.namaJabatan, nama, "ABK");
    }
  }
  for (const row of input.pegawai) {
    const nama = kandidatNamaJabatan(row.jabatan);
    if (nama !== null && namaKatalog.has(nama)) {
      catatAlias(row.jabatan, nama, "SIMPEG");
    }
  }

  // 3. Resolusi lewat alias — satu jalur, bukan pencocokan teks ad hoc.
  const resolusi = (mentah: string): string | null => {
    const lewatAlias = aliasKeNama.get(normalisasiAlias(mentah));
    if (lewatAlias) return lewatAlias;
    const nama = kandidatNamaJabatan(mentah);
    return nama !== null && namaKatalog.has(nama) ? nama : null;
  };

  const formasiTautan: TautanBaru[] = [];
  const formasiTakTeresolusi: Array<{ id: string; namaJabatan: string }> = [];
  for (const row of input.formasi) {
    const nama = resolusi(row.namaJabatan);
    if (nama === null) {
      formasiTakTeresolusi.push({ id: row.id, namaJabatan: row.namaJabatan });
      continue;
    }
    if (row.jabatanId === null) formasiTautan.push({ id: row.id, namaJabatan: nama });
  }

  const pegawaiTautan: TautanBaru[] = [];
  const gagal = new Map<string, { jumlah: number; sebab: SebabTakTeresolusi }>();
  for (const row of input.pegawai) {
    const nama = resolusi(row.jabatan);
    if (nama === null) {
      const kandidat = kandidatNamaJabatan(row.jabatan);
      const sebab: SebabTakTeresolusi =
        kandidat === null ? "BUKAN_NAMA_JABATAN" : "BELUM_ADA_DI_KATALOG";
      const kunci = kandidat ?? row.jabatan;
      const kini = gagal.get(kunci);
      gagal.set(kunci, { jumlah: (kini?.jumlah ?? 0) + 1, sebab });
      continue;
    }
    if (row.jabatanId === null) pegawaiTautan.push({ id: row.id, namaJabatan: nama });
  }

  const rumpunDiperbaiki = input.jabatanTerdaftar
    .filter((row) => row.rumpun !== undefined)
    .map((row) => ({ nama: row.nama, rumpun: deriveRumpunJabatan(row.nama) }))
    .filter((row, i) => row.rumpun !== input.jabatanTerdaftar[i].rumpun);

  return {
    jabatanBaru: urutkan(jabatanBaru, (row) => row.nama),
    rumpunDiperbaiki: urutkan(rumpunDiperbaiki, (row) => row.nama),
    aliasBaru: urutkan(aliasBaru, (row) => row.alias),
    formasiTautan,
    pegawaiTautan,
    formasiTakTeresolusi: urutkan(formasiTakTeresolusi, (row) => row.namaJabatan),
    pegawaiTakTeresolusi: urutkan(
      [...gagal.entries()].map(([nilai, info]) => ({ nilai, ...info })),
      (row) => row.nilai
    ),
  };
}
