import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import { hitungAkUsulan } from "../src/core/use-cases/usulan-kp/hitung-ak-usulan";
import type { IUsulanKpStore } from "../src/core/repositories/IUsulanKpStore";

type Fake = Record<string, unknown>;
const asStore = (fake: Fake) =>
  fake as unknown as Pick<
    IUsulanKpStore,
    "findLatestPakSampai" | "findAkBulananSetelah" | "findGolongan"
  >;

describe("angka kredit usulan untuk golongan tanpa ambang", () => {
  it("tidak memenuhi syarat dan tidak melempar error", async () => {
    const hasil = await hitungAkUsulan(
      asStore({
        findLatestPakSampai: async () => null,
        findAkBulananSetelah: async () => [],
        findGolongan: async () => ({ id: "g-pppk", kode: "IX", batasAtas: null }),
      }),
      "pegawai-pppk",
      "g-pppk"
    );

    assert.equal(hasil.statusAk, false);
    assert.equal(hasil.akSaatUsul, 0);
    assert.deepEqual(hasil.golonganAwal, {
      id: "g-pppk",
      kode: "IX",
      batasAtas: null,
    });
  });

  it("tetap memenuhi syarat bila golongan PNS punya ambang", async () => {
    const hasil = await hitungAkUsulan(
      asStore({
        findLatestPakSampai: async () => null,
        findAkBulananSetelah: async () => [{ akFinal: 210 }],
        findGolongan: async () => ({ id: "g-iiic", kode: "III/c", batasAtas: 200 }),
      }),
      "pegawai-pns",
      "g-iiic"
    );

    assert.equal(hasil.statusAk, true);
    assert.equal(hasil.akSaatUsul, 210);
  });
});
