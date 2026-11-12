/**
 * Unit test: ringkasAnomaliTim.
 *
 * Anomali keanggotaan hanya dilaporkan, tidak diperbaiki otomatis — pola
 * `drift` di `kepemimpinan-unit.ts`. Inti yang diuji di sini:
 *
 * - PEGAWAI_TIDAK_AKTIF untuk status selain AKTIF (NON_AKTIF, CUTI);
 * - PEGAWAI_DIHAPUS bila deletedAt terisi;
 * - urutan kode stabil: PEGAWAI_TIDAK_AKTIF, PEGAWAI_DIHAPUS.
 * - LUAR_SATKER / PRIMARY / SECONDARY tidak lagi relevan (tim org-wide).
 */

import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import { ringkasAnomaliTim } from "../src/shared/lib/anomali-tim";
import { StatusPegawai } from "../src/generated/prisma/client";

function pegawai(
  overrides: Partial<{
    status: StatusPegawai;
    deletedAt: Date | null;
  }> = {},
) {
  return {
    status: StatusPegawai.AKTIF,
    deletedAt: null,
    ...overrides,
  };
}

describe("ringkasAnomaliTim", () => {
  it("pegawai aktif → tanpa anomali", () => {
    assert.deepEqual(ringkasAnomaliTim(pegawai()), []);
  });

  it("status NON_AKTIF → PEGAWAI_TIDAK_AKTIF", () => {
    assert.deepEqual(
      ringkasAnomaliTim(pegawai({ status: StatusPegawai.NON_AKTIF })),
      [{ kode: "PEGAWAI_TIDAK_AKTIF" }],
    );
  });

  it("status NON_AKTIF maupun CUTI → PEGAWAI_TIDAK_AKTIF", () => {
    for (const status of [StatusPegawai.NON_AKTIF, StatusPegawai.CUTI]) {
      assert.deepEqual(ringkasAnomaliTim(pegawai({ status })), [
        { kode: "PEGAWAI_TIDAK_AKTIF" },
      ]);
    }
  });

  it("deletedAt terisi → PEGAWAI_DIHAPUS", () => {
    assert.deepEqual(
      ringkasAnomaliTim(pegawai({ deletedAt: new Date("2026-06-01") })),
      [{ kode: "PEGAWAI_DIHAPUS" }],
    );
  });

  it("kombinasi nonaktif + terhapus → dua kode, urutan stabil", () => {
    assert.deepEqual(
      ringkasAnomaliTim(
        pegawai({
          status: StatusPegawai.NON_AKTIF,
          deletedAt: new Date("2026-06-01"),
        }),
      ),
      [{ kode: "PEGAWAI_TIDAK_AKTIF" }, { kode: "PEGAWAI_DIHAPUS" }],
    );
  });
});
