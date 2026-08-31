import assert from "node:assert/strict";
import { describe, it } from "vitest";
import {
  buildAnggotaBody,
  formatBulkSummary,
  pegawaiOptionLabel,
  resolvePegawaiIds,
} from "../src/app/(dashboard)/(kepegawaian)/tim-kerja/anggota-form-shared";

describe("pegawaiOptionLabel", () => {
  it("nama saja bila satu satker dengan tim", () => {
    assert.equal(pegawaiOptionLabel("Ana", "u1", "u1"), "Ana");
  });

  it("menandai satker lain", () => {
    assert.equal(pegawaiOptionLabel("Ana", "u2", "u1"), "Ana (satker lain)");
  });
});

describe("resolvePegawaiIds", () => {
  it("ketua — hanya pegawaiId tunggal", () => {
    assert.deepEqual(resolvePegawaiIds("KETUA", "p1", ["p2", "p3"]), ["p1"]);
  });

  it("ketua — kosong bila belum dipilih", () => {
    assert.deepEqual(resolvePegawaiIds("KETUA", "", ["p2"]), []);
  });

  it("anggota — unique dari checkbox", () => {
    assert.deepEqual(resolvePegawaiIds("ANGGOTA", "p1", ["p2", "p2", "p3", ""]), [
      "p2",
      "p3",
    ]);
  });

  it("peran kosong — tidak ada id", () => {
    assert.deepEqual(resolvePegawaiIds("", "p1", ["p2"]), []);
  });
});

describe("buildAnggotaBody", () => {
  it("selalu kirim jenis PRIMARY; keterangan kosong di-drop", () => {
    const body = buildAnggotaBody({
      pegawaiId: "p1",
      peran: "ANGGOTA",
      tanggalEfektif: "2026-09-01",
      keterangan: "  ",
    });
    assert.deepEqual(body, {
      pegawaiId: "p1",
      peran: "ANGGOTA",
      jenis: "PRIMARY",
      tanggalEfektif: "2026-09-01",
    });
  });

  it("keterangan terisi ikut terkirim", () => {
    const body = buildAnggotaBody({
      pegawaiId: "p1",
      peran: "KETUA",
      tanggalEfektif: "2026-09-01",
      keterangan: "  SK 1  ",
    });
    assert.equal(body.keterangan, "SK 1");
    assert.equal(body.jenis, "PRIMARY");
    assert.equal(body.peran, "KETUA");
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
