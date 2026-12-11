import { describe, expect, it } from "bun:test";
import { AuthorizationError, ValidationError } from "../src/core/errors/domain-error";
import { PratinjauMitraSuratTugas } from "../src/core/use-cases/layanan/PratinjauMitraSuratTugas";
import { BATAS_BARIS_MITRA, parseMitraWorkbook } from "../src/infrastructure/layanan/parse-mitra-workbook";
import { KOLOM_EKSPOR, PRIBADI_SINTETIS, barisMitra, bukuKerja } from "./helpers/mitra-workbook";

const JUDUL = [...KOLOM_EKSPOR];

function alasanGalat(fn: () => unknown): unknown {
  try {
    fn();
  } catch (e) {
    expect(e).toBeInstanceOf(ValidationError);
    return (e as ValidationError).details;
  }
  throw new Error("tidak melempar");
}

describe("parseMitraWorkbook", () => {
  it("menyaring baris sesuai spec §7 dan menghitung yang dilewati", () => {
    const buku = bukuKerja([
      ["Daftar Mitra Sintetis"],
      [],
      JUDUL,
      barisMitra("Mitra Satu", "Petugas Pendataan", "1001", "Diterima", 1),
      [],
      barisMitra("Mitra Dua", "Petugas Pendataan", "1002", "Penawaran Kerja Dibatalkan", 2),
      barisMitra("Mitra Satu Ganda", "Petugas Pemeriksaan", "1001", "Diterima", 3),
      barisMitra("", "Petugas Pendataan", "1003", "Diterima", 4),
      barisMitra("Mitra Lima", "Petugas Pengolahan", 1005, " diterima ", 5),
      barisMitra("Mitra Enam", "Petugas Pendataan", "ABC", "Diterima", 6),
      barisMitra("Mitra Tujuh", "", "1007", "Diterima", 7),
      barisMitra("  Mitra   Delapan ", "Petugas Pendataan", "", "Diterima", 8),
    ]);

    const hasil = parseMitraWorkbook(buku);

    expect(hasil.rows).toEqual([
      { nama: "Mitra Satu", posisi: "Petugas Pendataan", sobatId: "1001" },
      { nama: "Mitra Lima", posisi: "Petugas Pengolahan", sobatId: "1005" },
      { nama: "Mitra Delapan", posisi: "Petugas Pendataan", sobatId: null },
    ]);
    // Dibatalkan, SOBAT ID ganda, nama kosong, SOBAT ID bukan angka, posisi kosong; baris kosong total tidak dihitung.
    expect(hasil.dilewati).toBe(5);
  });

  it("mengenali judul tanpa memperhatikan huruf besar dan spasi di tepi", () => {
    const buku = bukuKerja([
      [" nama lengkap ", "POSISI", "sobat id", "Status Seleksi"],
      ["Mitra Satu", "Petugas", "1", "Diterima"],
    ]);
    expect(parseMitraWorkbook(buku).rows).toHaveLength(1);
  });

  it("tidak membawa kolom lain keluar dari parser", () => {
    const buku = bukuKerja([JUDUL, barisMitra("Mitra Satu", "Petugas", "1001", "Diterima")]);
    const hasil = parseMitraWorkbook(buku);
    expect(Object.keys(hasil.rows[0]).sort()).toEqual(["nama", "posisi", "sobatId"]);
    const json = JSON.stringify(hasil);
    for (const nilai of PRIBADI_SINTETIS) expect(json).not.toContain(nilai);
  });

  it("menolak berkas tanpa judul kolom yang lengkap", () => {
    const tanpaStatus = bukuKerja([
      ["Nama Lengkap", "Posisi", "SOBAT ID"],
      ["Mitra Satu", "Petugas", "1"],
    ]);
    expect(alasanGalat(() => parseMitraWorkbook(tanpaStatus))).toEqual({
      alasan: "HEADER_MITRA_TIDAK_DIKENALI",
    });
    expect(alasanGalat(() => parseMitraWorkbook(bukuKerja([[]])))).toEqual({
      alasan: "HEADER_MITRA_TIDAK_DIKENALI",
    });
  });

  it("memakai lembar pertama yang memuat judul", () => {
    const buku = bukuKerja([["Catatan"]], [JUDUL, barisMitra("Mitra Satu", "Petugas", "1", "Diterima")]);
    expect(parseMitraWorkbook(buku).rows).toHaveLength(1);
  });

  it("membatasi 500 baris dan menghitung kelebihannya", () => {
    const data = Array.from({ length: BATAS_BARIS_MITRA + 2 }, (_, i) =>
      barisMitra(`Mitra ${i}`, "Petugas", String(2000 + i), "Diterima", i),
    );
    const hasil = parseMitraWorkbook(bukuKerja([JUDUL, ...data]));
    expect(hasil.rows).toHaveLength(BATAS_BARIS_MITRA);
    expect(hasil.dilewati).toBe(2);
  });

  it("judul saja menghasilkan daftar kosong", () => {
    expect(parseMitraWorkbook(bukuKerja([JUDUL]))).toEqual({ rows: [], dilewati: 0 });
  });

  it("arsip Excel yang rusak ditolak tanpa membawa pesan pustaka", () => {
    const rusak = Buffer.concat([Buffer.from("PK\x03\x04"), Buffer.alloc(40, 7)]);
    expect(alasanGalat(() => parseMitraWorkbook(rusak))).toEqual({ alasan: "BERKAS_TIDAK_DAPAT_DIBACA" });
  });

  it("teks biasa tidak dikenali sebagai ekspor mitra", () => {
    const details = alasanGalat(() => parseMitraWorkbook(Buffer.from("bukan excel, rahasia-sintetis")));
    expect(details).toEqual({ alasan: "HEADER_MITRA_TIDAK_DIKENALI" });
  });
});

describe("PratinjauMitraSuratTugas", () => {
  const pembaca = (pegawaiId: string | null) => ({ pembaca: { muatPembaca: async () => ({ pegawaiId }) } }) as never;

  it("menolak akun tanpa pegawai tanpa membaca berkas", async () => {
    let dibaca = false;
    const uc = new PratinjauMitraSuratTugas(pembaca(null), () => {
      dibaca = true;
      return { rows: [], dilewati: 0 };
    });
    const hasil = await uc.execute({ userId: "u", buffer: Buffer.alloc(1) });
    expect(!hasil.ok && hasil.error).toBeInstanceOf(AuthorizationError);
    expect(dibaca).toBe(false);
  });

  it("mengembalikan galat domain pembaca sebagai Result", async () => {
    const uc = new PratinjauMitraSuratTugas(pembaca("p"), parseMitraWorkbook);
    const hasil = await uc.execute({ userId: "u", buffer: bukuKerja([["x"]]) });
    expect(!hasil.ok && hasil.error).toBeInstanceOf(ValidationError);
  });

  it("melempar ulang galat selain domain", async () => {
    const uc = new PratinjauMitraSuratTugas(pembaca("p"), () => {
      throw new TypeError("rusak");
    });
    await expect(uc.execute({ userId: "u", buffer: Buffer.alloc(1) })).rejects.toThrow("rusak");
  });
});
