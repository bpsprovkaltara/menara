/**
 * Use case GetUsulan — satu usulan via store; absen → NOT_FOUND (route tidak
 * lagi memegang repository langsung).
 */
import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import { GetUsulan } from "../src/core/use-cases/usulan-kp/GetUsulan";
import type { IUsulanKpStore } from "../src/core/repositories/IUsulanKpStore";
import { UsulanKenaikanPangkat } from "../src/core/entities/UsulanKenaikanPangkat";

function entity(id: string): UsulanKenaikanPangkat {
  return UsulanKenaikanPangkat.reconstitute({
    id,
    pegawaiId: `peg-${id}`,
    periodeId: null,
    golonganAwalId: null,
    golonganTujuanId: null,
    akSaatUsul: 0,
    statusAk: false,
    statusDokumen: "BELUM_LENGKAP",
    statusUjiKompetensi: "TIDAK_PERLU",
    statusUsulan: "DRAFT",
    pegawaiNipSnapshot: "nip",
    pegawaiNamaSnapshot: "Nama",
    golonganAwalKodeSnapshot: null,
    golonganTujuanKodeSnapshot: null,
    periodeNamaSnapshot: null,
    periodeTanggalEfektifSnapshot: null,
    akFormulaVersion: "v1",
    computedAt: new Date("2026-01-01"),
    catatanVerifikator: null,
    createdBy: null,
    updatedBy: null,
    createdAt: new Date("2026-01-01"),
    updatedAt: new Date("2026-01-01"),
  });
}

function store(found: UsulanKenaikanPangkat | null): IUsulanKpStore {
  return { findById: async () => found } as unknown as IUsulanKpStore;
}

describe("GetUsulan", () => {
  it("ditemukan → ok dengan entity yang sama", async () => {
    const result = await new GetUsulan(store(entity("u1"))).execute("u1");
    assert.equal(result.ok, true);
    if (result.ok) assert.equal(result.value.id, "u1");
  });

  it("tidak ada → err NOT_FOUND", async () => {
    const result = await new GetUsulan(store(null)).execute("hilang");
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.error.code, "NOT_FOUND");
  });
});
