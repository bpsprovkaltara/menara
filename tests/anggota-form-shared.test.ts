import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import {
  buildAnggotaBody,
  formatBulkSummary,
  resolvePegawaiIds,
} from "../src/app/(dashboard)/(kepegawaian)/tim-kerja/anggota-form-shared";

describe("resolvePegawaiIds", () => {
  it("unique dari multi-select — semua slot, tanpa special-case ketua", () => {
    assert.deepEqual(resolvePegawaiIds(["p2", "p2", "p3", ""]), ["p2", "p3"]);
  });

  it("kosong bila belum dipilih", () => {
    assert.deepEqual(resolvePegawaiIds([]), []);
  });
});

describe("buildAnggotaBody", () => {
  it("unitKerjaId + jabatanPenugasanId; tanpa jenis/peran; keterangan kosong di-drop", () => {
    const body = buildAnggotaBody({
      pegawaiId: "p1",
      unitKerjaId: "u1",
      jabatanPenugasanId: "j1",
      tanggalEfektif: "2026-09-01",
      keterangan: "  ",
    });
    assert.deepEqual(body, {
      pegawaiId: "p1",
      unitKerjaId: "u1",
      jabatanPenugasanId: "j1",
      tanggalEfektif: "2026-09-01",
    });
    assert.ok(!("jenis" in body));
    assert.ok(!("peran" in body));
  });

  it("keterangan terisi ikut terkirim", () => {
    const body = buildAnggotaBody({
      pegawaiId: "p1",
      unitKerjaId: "u1",
      jabatanPenugasanId: "j1",
      tanggalEfektif: "2026-09-01",
      keterangan: "  SK 1  ",
    });
    assert.equal(body.keterangan, "SK 1");
    assert.equal(body.unitKerjaId, "u1");
    assert.equal(body.jabatanPenugasanId, "j1");
    assert.ok(!("jenis" in body));
    assert.ok(!("peran" in body));
  });
});

describe("formatBulkSummary", () => {
  it("semua sukses — banyak", () => {
    const s = formatBulkSummary([
      { pegawaiId: "1", nama: "A", ok: true },
      { pegawaiId: "2", nama: "B", ok: true },
    ]);
    assert.equal(s.allOk, true);
    assert.equal(s.message, "2 anggota ditambahkan.");
  });

  it("satu sukses", () => {
    const s = formatBulkSummary([{ pegawaiId: "1", nama: "Ana", ok: true }]);
    assert.equal(s.message, "Ana ditambahkan.");
  });

  it("campuran", () => {
    const s = formatBulkSummary([
      { pegawaiId: "1", nama: "A", ok: true },
      { pegawaiId: "2", nama: "B", ok: false, error: "sudah anggota" },
    ]);
    assert.equal(s.allOk, false);
    assert.equal(s.noneOk, false);
    assert.equal(s.message, "Berhasil: A. Gagal: B (sudah anggota).");
  });

  it("semua gagal", () => {
    const s = formatBulkSummary([
      { pegawaiId: "1", nama: "A", ok: false, error: "konflik" },
    ]);
    assert.equal(s.noneOk, true);
    assert.equal(s.message, "Gagal: A (konflik).");
  });

  it("kosong", () => {
    const s = formatBulkSummary([]);
    assert.equal(s.message, "Pilih paling tidak satu pegawai.");
  });
});
