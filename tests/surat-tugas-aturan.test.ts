import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import {
  judulSuratTugas,
  periksaSuratTugas,
  rentangTanggal,
  untukBawaan,
  type IsianSuratTugas,
} from "@/core/services/surat-tugas";
import { transisiTersedia, periksaTransisiTiket } from "@/core/services/tiket-transisi";
import { suratTugasSchema } from "@/shared/validations/surat-tugas.validation";
import { buatTiketSchema } from "@/shared/validations/layanan.validation";
import { isianSurat, PEG_A, PEG_B } from "./helpers/surat-tugas-fixture";

const mitra = (sobatId: string | null, nama = "Mitra Uji") =>
  ({ jenis: "MITRA", nama, posisi: "Pencacah", sobatId }) as const;

describe("judul dan kalimat Untuk", () => {
  it("judul dipotong 150 karakter tanpa membelah pasangan surogat", () => {
    assert.equal(judulSuratTugas("Rapat"), "Surat tugas: Rapat");
    const judul = judulSuratTugas("a".repeat(136) + "😀😀");
    assert.equal(Array.from(judul).length, 150);
    assert.ok(judul.endsWith("😀"));
  });

  it("rentang tanggal ringkas menurut bulan dan tahun", () => {
    assert.equal(rentangTanggal("2026-12-03", "2026-12-03"), "3 Desember 2026");
    assert.equal(rentangTanggal("2026-12-03", "2026-12-05"), "3–5 Desember 2026");
    assert.equal(rentangTanggal("2026-11-30", "2026-12-02"), "30 November – 2 Desember 2026");
    assert.equal(rentangTanggal("2026-12-31", "2027-01-02"), "31 Desember 2026 – 2 Januari 2027");
  });

  it("kalimat Untuk kosong selama salah satu bidang belum terisi atau tanggal terbalik", () => {
    assert.equal(
      untukBawaan("Pelatihan", "Tarakan", "2026-12-03", "2026-12-05"),
      "Sebagai peserta Pelatihan yang diselenggarakan di Tarakan tanggal 3–5 Desember 2026",
    );
    assert.equal(untukBawaan("", "Tarakan", "2026-12-03", "2026-12-05"), "");
    assert.equal(untukBawaan("Pelatihan", "Tarakan", "2026-12-05", "2026-12-03"), "");
  });
});

describe("aturan surat tugas (dipakai use case dan schema)", () => {
  const periksa = (ubah: Partial<IsianSuratTugas>) => periksaSuratTugas(isianSurat(ubah));

  it("isian sah lolos; mitra tanpa SOBAT ID boleh berulang", () => {
    assert.equal(periksa({}), null);
    assert.equal(periksa({ penerima: [mitra(null), mitra(null)] }), null);
  });

  it("menolak tanggal terbalik, rujukan sebagian, dan jumlah di luar 1–100", () => {
    assert.equal(periksa({ tanggalSelesai: "2026-12-01" })?.bidang, "tanggalSelesai");
    assert.equal(periksa({ rujukanNomor: "B-1" })?.bidang, "rujukanPengirim");
    assert.equal(periksa({ penerima: [] })?.bidang, "penerima");
    assert.equal(periksa({ penerima: Array.from({ length: 101 }, () => mitra(null)) })?.bidang, "penerima");
  });

  it("menolak pegawai ganda dan SOBAT ID ganda", () => {
    const peg = { jenis: "PEGAWAI", pegawaiId: PEG_A } as const;
    assert.equal(periksa({ penerima: [peg, peg] })?.bidang, "penerima");
    assert.equal(periksa({ penerima: [mitra("123"), mitra("123", "Lain")] })?.bidang, "penerima");
    assert.equal(periksa({ penerima: [peg, { jenis: "PEGAWAI", pegawaiId: PEG_B }] }), null);
  });
});

describe("suratTugasSchema", () => {
  const parse = (ubah: Record<string, unknown>) => suratTugasSchema.safeParse({ ...isianSurat(), ...ubah });

  it("merapikan teks dan mengosongkan bidang opsional menjadi null", () => {
    const hasil = parse({
      kegiatan: "  Rapat  ",
      rujukanPengirim: "",
      rujukanNomor: "  ",
      penerima: [{ jenis: "MITRA", nama: " Budi ", posisi: "Pencacah", sobatId: "" }],
    });
    assert.equal(hasil.success, true);
    assert.equal(hasil.data?.kegiatan, "Rapat");
    assert.equal(hasil.data?.rujukanPengirim, null);
    assert.equal(hasil.data?.rujukanTanggal, null);
    assert.deepEqual(hasil.data?.penerima[0], { jenis: "MITRA", nama: "Budi", posisi: "Pencacah", sobatId: null });
  });

  it("menolak bidang wajib kosong, melebihi batas, tanggal palsu, dan aturan lintas bidang", () => {
    for (const ubah of [
      { kegiatan: " " },
      { lokasi: "x".repeat(301) },
      { untuk: "x".repeat(2001) },
      { tanggalMulai: "2026-02-30" },
      { tanggalSelesai: "2026-12-01" },
      { rujukanPengirim: "BPS RI" },
      { penerima: [] },
      { penerima: [mitra("12a")] },
      { penerima: [{ jenis: "PEGAWAI", pegawaiId: PEG_A, nama: "Palsu" }] },
      { menimbang: "sisipan" },
    ]) {
      assert.equal(parse(ubah).success, false, JSON.stringify(ubah).slice(0, 60));
    }
  });

  it("menerima id pegawai berbentuk UUID tanpa bit versi RFC (data seed), menolak bukan UUID", () => {
    const penerima = (pegawaiId: string) => parse({ penerima: [{ jenis: "PEGAWAI", pegawaiId }] }).success;
    assert.equal(penerima("10000000-0000-0000-0000-000000000002"), true);
    assert.equal(penerima("bukan-uuid"), false);
  });

  it("buatTiketSchema: SURAT_TUGAS tanpa judul, uraian opsional", () => {
    const dasar = { laci: "PERMINTAAN", jenisPermintaan: "SURAT_TUGAS", kirimKeProvinsi: false, suratTugas: isianSurat() };
    const hasil = buatTiketSchema.safeParse(dasar);
    assert.equal(hasil.success, true);
    assert.equal(buatTiketSchema.safeParse({ ...dasar, judul: "Judul sendiri" }).success, false);
    assert.equal(buatTiketSchema.safeParse({ ...dasar, suratTugas: undefined }).success, false);
  });
});

describe("transisi SURAT_TUGAS", () => {
  const tersedia = (status: "TERBUKA" | "DIPROSES", aktor: "PEMILIK" | "PENJAWAB") =>
    transisiTersedia("PERMINTAAN", "SURAT_TUGAS", status, aktor);

  it("petugas memproses atau menolak; pemilik membatalkan hanya selagi TERBUKA", () => {
    assert.deepEqual(tersedia("TERBUKA", "PENJAWAB"), ["DIPROSES", "DITOLAK"]);
    assert.deepEqual(tersedia("DIPROSES", "PENJAWAB"), ["DITOLAK"]);
    assert.deepEqual(tersedia("TERBUKA", "PEMILIK"), ["DIBATALKAN"]);
    assert.deepEqual(tersedia("DIPROSES", "PEMILIK"), []);
  });

  it("DIKABULKAN tidak dapat dicapai lewat route status generik", () => {
    assert.equal(
      periksaTransisiTiket({
        laci: "PERMINTAAN",
        jenis: "SURAT_TUGAS",
        dari: "DIPROSES",
        ke: "DIKABULKAN",
        aktor: "PENJAWAB",
        catatan: "x",
        adaLampiranPetugas: true,
      }),
      "TIDAK_TERDAFTAR",
    );
  });
});
