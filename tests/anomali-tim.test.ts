/**
 * Unit test: ringkasAnomaliTim.
 *
 * Anomali keanggotaan hanya dilaporkan, tidak diperbaiki otomatis — pola
 * `drift` di `kepemimpinan-unit.ts`. Inti yang diuji di sini:
 *
 * - `LUAR_SATKER` HANYA untuk baris PRIMARY; SECONDARY lintas satker adalah
 *   keadaan sah (keputusan desain #10) — tidak pernah anomali;
 * - subtree tim sudah dihitung pemanggil (`kumpulkanSubtreeUnit`) dan selalu
 *   menyertakan unit root tim sendiri;
 * - urutan kode stabil: LUAR_SATKER, PEGAWAI_TIDAK_AKTIF, PEGAWAI_DIHAPUS.
 */

import assert from "node:assert/strict";
import { describe, it } from "vitest";
import { ringkasAnomaliTim } from "../src/shared/lib/anomali-tim";
import { KeanggotaanTim } from "../src/core/entities/KeanggotaanTim";
import { StatusPegawai } from "../src/generated/prisma/client";

const TIM_UNIT = "unit-tarakan";
const UNIT_LAIN = "unit-nunukan";

function anggota(
  overrides: Partial<Parameters<typeof KeanggotaanTim.reconstitute>[0]> = {},
) {
  return KeanggotaanTim.reconstitute({
    id: "keanggotaan-1",
    timKerjaId: "tim-1",
    pegawaiId: "pegawai-1",
    peran: "ANGGOTA",
    jenis: "PRIMARY",
    sumber: "MANUAL",
    tglMulai: new Date("2026-01-01"),
    tglSelesai: null,
    keterangan: null,
    createdAt: new Date("2026-01-01"),
    updatedAt: new Date("2026-01-01"),
    ...overrides,
  });
}

function pegawai(
  overrides: Partial<{
    unitKerjaId: string;
    status: StatusPegawai;
    deletedAt: Date | null;
  }> = {},
) {
  return {
    unitKerjaId: TIM_UNIT,
    status: StatusPegawai.AKTIF,
    deletedAt: null,
    ...overrides,
  };
}

const tim = { unitKerjaId: TIM_UNIT };
const subtree = new Set([TIM_UNIT, "unit-tarakan-mudik"]);

describe("ringkasAnomaliTim", () => {
  it("PRIMARY dalam subtree, pegawai aktif → tanpa anomali", () => {
    assert.deepEqual(
      ringkasAnomaliTim(anggota(), tim, pegawai(), subtree),
      [],
    );
  });

  it("PRIMARY lintas satker → LUAR_SATKER", () => {
    assert.deepEqual(
      ringkasAnomaliTim(
        anggota(),
        tim,
        pegawai({ unitKerjaId: UNIT_LAIN }),
        subtree,
      ),
      [{ kode: "LUAR_SATKER" }],
    );
  });

  it("SECONDARY lintas satker → tidak pernah LUAR_SATKER (keadaan sah)", () => {
    assert.deepEqual(
      ringkasAnomaliTim(
        anggota({ jenis: "SECONDARY" }),
        tim,
        pegawai({ unitKerjaId: UNIT_LAIN }),
        subtree,
      ),
      [],
    );
  });

  it("SECONDARY sesuai satker tapi nonaktif → PEGAWAI_TIDAK_AKTIF", () => {
    assert.deepEqual(
      ringkasAnomaliTim(
        anggota({ jenis: "SECONDARY" }),
        tim,
        pegawai({ status: StatusPegawai.NON_AKTIF }),
        subtree,
      ),
      [{ kode: "PEGAWAI_TIDAK_AKTIF" }],
    );
  });

  it("status NON_AKTIF maupun CUTI → PEGAWAI_TIDAK_AKTIF", () => {
    for (const status of [StatusPegawai.NON_AKTIF, StatusPegawai.CUTI]) {
      assert.deepEqual(
        ringkasAnomaliTim(anggota(), tim, pegawai({ status }), subtree),
        [{ kode: "PEGAWAI_TIDAK_AKTIF" }],
      );
    }
  });

  it("deletedAt terisi → PEGAWAI_DIHAPUS", () => {
    assert.deepEqual(
      ringkasAnomaliTim(
        anggota(),
        tim,
        pegawai({ deletedAt: new Date("2026-06-01") }),
        subtree,
      ),
      [{ kode: "PEGAWAI_DIHAPUS" }],
    );
  });

  it("kombinasi lintas satker + nonaktif + terhapus → tiga kode, urutan stabil", () => {
    assert.deepEqual(
      ringkasAnomaliTim(
        anggota(),
        tim,
        pegawai({
          unitKerjaId: UNIT_LAIN,
          status: StatusPegawai.NON_AKTIF,
          deletedAt: new Date("2026-06-01"),
        }),
        subtree,
      ),
      [
        { kode: "LUAR_SATKER" },
        { kode: "PEGAWAI_TIDAK_AKTIF" },
        { kode: "PEGAWAI_DIHAPUS" },
      ],
    );
  });

  it("subtree menyertakan unit root tim sendiri → bersih", () => {
    assert.deepEqual(
      ringkasAnomaliTim(anggota(), tim, pegawai({ unitKerjaId: TIM_UNIT }), subtree),
      [],
    );
  });
});
