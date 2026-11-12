import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import golongan from "../prisma/seed-data/golongan.json";

type BarisGolongan = {
  kode: string;
  jenis: "PNS" | "PPPK";
  jabatanNormal: string | null;
  batasBawah: number | null;
  batasAtas: number | null;
  nilaiDasar: number | null;
};

const baris = golongan as BarisGolongan[];

describe("data referensi golongan", () => {
  it("setiap baris menyatakan jenisnya", () => {
    for (const g of baris) {
      assert.ok(
        g.jenis === "PNS" || g.jenis === "PPPK",
        `golongan ${g.kode} tidak punya jenis yang sah`
      );
    }
  });

  it("golongan PNS tetap membawa ambang angka kredit lengkap", () => {
    const pns = baris.filter((g) => g.jenis === "PNS");
    assert.equal(pns.length, 13);
    for (const g of pns) {
      assert.equal(typeof g.batasBawah, "number", `batasBawah ${g.kode}`);
      assert.equal(typeof g.batasAtas, "number", `batasAtas ${g.kode}`);
      assert.equal(typeof g.nilaiDasar, "number", `nilaiDasar ${g.kode}`);
    }
  });

  it("golongan PPPK tidak memakai ambang angka kredit", () => {
    const pppk = baris.filter((g) => g.jenis === "PPPK");
    assert.deepEqual(
      pppk.map((g) => g.kode),
      ["V", "VII", "IX"]
    );
    for (const g of pppk) {
      assert.equal(g.batasBawah, null, `batasBawah ${g.kode}`);
      assert.equal(g.batasAtas, null, `batasAtas ${g.kode}`);
      assert.equal(g.nilaiDasar, null, `nilaiDasar ${g.kode}`);
    }
  });

  it("kombinasi jenis dan kode unik", () => {
    const kunci = baris.map((g) => `${g.jenis}:${g.kode}`);
    assert.equal(new Set(kunci).size, kunci.length);
  });
});
