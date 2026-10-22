import assert from "node:assert/strict";
import { describe, it } from "vitest";
import {
  STATUS_AKHIR,
  bolehMembalasTiket,
  periksaTransisiTiket,
  transisiTersedia,
} from "@/core/services/tiket-transisi";

const dasar = {
  laci: "KONSULTASI",
  jenis: null,
  dari: "TERBUKA",
  ke: "SELESAI",
} as const;

describe("periksaTransisiTiket (R1 konsultasi)", () => {
  it("penjawab boleh menyelesaikan konsultasi terbuka", () => {
    assert.equal(periksaTransisiTiket({ ...dasar, aktor: "PENJAWAB" }), null);
  });

  it("pemilik tidak boleh menandai konsultasi selesai", () => {
    assert.equal(periksaTransisiTiket({ ...dasar, aktor: "PEMILIK" }), "AKTOR");
  });

  it("tanpa aktor ditolak sebagai AKTOR", () => {
    assert.equal(periksaTransisiTiket({ ...dasar, aktor: null }), "AKTOR");
  });

  it("tiket SELESAI tidak punya transisi keluar", () => {
    for (const ke of ["SELESAI", "TERBUKA"] as const) {
      assert.equal(
        periksaTransisiTiket({ ...dasar, dari: "SELESAI", ke, aktor: "PENJAWAB" }),
        "TIKET_DITUTUP",
      );
    }
  });

  it("TERBUKA ke TERBUKA tidak terdaftar", () => {
    assert.equal(
      periksaTransisiTiket({ ...dasar, ke: "TERBUKA", aktor: "PENJAWAB" }),
      "TIDAK_TERDAFTAR",
    );
  });

  it("tidak menerima parameter peran: SUPER_ADMIN tidak punya bypass", () => {
    periksaTransisiTiket({
      ...dasar,
      aktor: "PEMILIK",
      // @ts-expect-error periksaTransisiTiket sengaja tanpa parameter AppRole
      role: "SUPER_ADMIN",
    });
  });
});

describe("transisiTersedia dan bolehMembalasTiket", () => {
  it("penjawab melihat SELESAI, pemilik tidak melihat apa pun", () => {
    assert.deepEqual(transisiTersedia("KONSULTASI", null, "TERBUKA", "PENJAWAB"), ["SELESAI"]);
    assert.deepEqual(transisiTersedia("KONSULTASI", null, "TERBUKA", "PEMILIK"), []);
  });

  it("tiket SELESAI tidak punya transisi tersedia", () => {
    assert.deepEqual(transisiTersedia("KONSULTASI", null, "SELESAI", "PENJAWAB"), []);
  });

  it("hanya tiket TERBUKA yang boleh dibalas", () => {
    assert.equal(bolehMembalasTiket("TERBUKA"), true);
    assert.equal(bolehMembalasTiket("SELESAI"), false);
  });

  it("STATUS_AKHIR memuat SELESAI saja pada R1", () => {
    assert.deepEqual([...STATUS_AKHIR], ["SELESAI"]);
  });
});
