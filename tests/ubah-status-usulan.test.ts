/**
 * Unit test: SIAP_USUL gating logic (validateGateSiapUsul).
 * Skips Prisma entirely — tests the pure gate function.
 */

import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import {
  validateGateSiapUsul,
  validateUsulanStatusTransition,
} from "../src/shared/lib/usulan-gate";

const passingUsulan = {
  statusAk: true,
  golonganAwalId: "g-awal",
  golonganTujuanId: "g-tujuan",
  statusDokumen: "LENGKAP",
  statusUjiKompetensi: "TIDAK_PERLU",
  periodeId: "p-1",
};

describe("validateGateSiapUsul", () => {
  it("lolos semua gate — mengembalikan null", () => {
    const result = validateGateSiapUsul(passingUsulan, true);
    assert.equal(result, null);
  });

  it("tolak: statusAk = false", () => {
    const result = validateGateSiapUsul({ ...passingUsulan, statusAk: false }, true);
    assert.ok(result?.includes("Angka Kredit"));
  });

  it("tolak: belum ada PenetapanPak", () => {
    const result = validateGateSiapUsul(passingUsulan, false);
    assert.ok(result?.includes("Penetapan PAK"));
  });

  it("tolak: golonganAwalId null", () => {
    const result = validateGateSiapUsul({ ...passingUsulan, golonganAwalId: null }, true);
    assert.ok(result?.toLowerCase().includes("golongan awal"));
  });

  it("tolak: golonganTujuanId null", () => {
    const result = validateGateSiapUsul({ ...passingUsulan, golonganTujuanId: null }, true);
    assert.ok(result?.toLowerCase().includes("golongan tujuan"));
  });

  it("tolak: statusDokumen = BELUM_LENGKAP", () => {
    const result = validateGateSiapUsul(
      { ...passingUsulan, statusDokumen: "BELUM_LENGKAP" },
      true
    );
    assert.ok(result?.includes("Dokumen"));
  });

  it("tolak: statusUjiKompetensi = PERLU", () => {
    const result = validateGateSiapUsul(
      { ...passingUsulan, statusUjiKompetensi: "PERLU" },
      true
    );
    assert.ok(result?.includes("Uji kompetensi"));
  });

  it("lulus: statusUjiKompetensi = LULUS dianggap aman", () => {
    const result = validateGateSiapUsul(
      { ...passingUsulan, statusUjiKompetensi: "LULUS" },
      true
    );
    assert.equal(result, null);
  });

  it("tolak: periodeId null", () => {
    const result = validateGateSiapUsul({ ...passingUsulan, periodeId: null }, true);
    assert.ok(result?.includes("Periode"));
  });
});

describe("validateUsulanStatusTransition", () => {
  it("mengizinkan alur normal DRAFT -> SIAP_VERIFIKASI -> SIAP_USUL -> DIUSULKAN", () => {
    assert.equal(validateUsulanStatusTransition("DRAFT", "SIAP_VERIFIKASI"), null);
    assert.equal(validateUsulanStatusTransition("SIAP_VERIFIKASI", "SIAP_USUL"), null);
    assert.equal(validateUsulanStatusTransition("SIAP_USUL", "DIUSULKAN"), null);
  });

  it("menolak loncatan status yang melewati gate verifikasi", () => {
    assert.match(
      validateUsulanStatusTransition("DRAFT", "DIUSULKAN") ?? "",
      /transisi status/i
    );
  });

  it("membuat DIUSULKAN terminal selain self-transition", () => {
    assert.equal(validateUsulanStatusTransition("DIUSULKAN", "DIUSULKAN"), null);
    assert.match(
      validateUsulanStatusTransition("DIUSULKAN", "DITOLAK") ?? "",
      /transisi status/i
    );
  });
});
