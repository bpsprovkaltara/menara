import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import { NILAI_SURAT_KOSONG, periksaFormSurat } from "../src/app/(dashboard)/layanan/surat-tugas-fields";
import { PEG_A } from "./helpers/surat-tugas-fixture";

const isi = {
  ...NILAI_SURAT_KOSONG,
  kegiatan: "Rapat",
  lokasi: "Tarakan",
  tanggalMulai: "2026-12-03",
  tanggalSelesai: "2026-12-03",
  penerima: [{ jenis: "PEGAWAI" as const, pegawaiId: PEG_A, nama: "Ani — BPS Uji" }],
};

describe("periksaFormSurat", () => {
  it("menyusun payload: Untuk bawaan terisi, nama pegawai tampilan tidak ikut dikirim", () => {
    const hasil = periksaFormSurat(isi);
    assert.ok(hasil.ok);
    assert.equal(hasil.data.untuk, "Sebagai peserta Rapat yang diselenggarakan di Tarakan tanggal 3 Desember 2026");
    assert.deepEqual(hasil.data.penerima, [{ jenis: "PEGAWAI", pegawaiId: PEG_A }]);
    assert.equal(hasil.data.rujukanTanggal, null);
  });

  it("isian mitra yang belum ditambahkan tidak hilang diam-diam", () => {
    const hasil = periksaFormSurat({ ...isi, drafMitra: { nama: "Budi", posisi: "", sobatId: "" } });
    assert.equal(hasil.ok, false);
  });

  it("pesan galat berbahasa Indonesia dari schema bersama", () => {
    const hasil = periksaFormSurat({ ...isi, penerima: [] });
    assert.ok(!hasil.ok);
    assert.match(hasil.pesan, /1–100 orang/);
  });
});
