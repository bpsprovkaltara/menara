import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import { hitungAkUsulan } from "../src/core/use-cases/usulan-kp/hitung-ak-usulan";

describe("PAK anchor period boundaries", () => {
  it("adds only monthly AK strictly after a current-year anchor", async () => {
    const currentYear = new Date().getFullYear();
    const captured: Array<{ pegawaiId: string; tahun: number; bulanMulai: number }> = [];
    const store = {
      findLatestPakSampai: async () => ({
        periodeAkhir: new Date(Date.UTC(currentYear, 2, 31)),
        nilaiPakLama: 100,
        nilaiAkIntegrasi: 0,
        nilaiAkKumulatif: 100,
        targetAkSnapshot: 110,
      }),
      findAkBulananSetelah: async (
        pegawaiId: string,
        tahun: number,
        bulanMulai: number
      ) => {
        captured.push({ pegawaiId, tahun, bulanMulai });
        return [{ akFinal: 5 }];
      },
      findGolongan: async () => ({ id: "gol-1", kode: "III/a", batasAtas: 150 }),
    } as unknown as Parameters<typeof hitungAkUsulan>[0];

    const result = await hitungAkUsulan(store, "pegawai-1", "gol-1");

    assert.equal(result.akSaatUsul, 105);
    assert.equal(result.statusAk, false);
    assert.equal(captured[0].pegawaiId, "pegawai-1");
    assert.equal(captured[0].tahun, currentYear);
    // Anchor berakhir Maret (bulan 3) → AK bulanan dihitung mulai bulan 4.
    assert.equal(captured[0].bulanMulai, 4);
  });
});
