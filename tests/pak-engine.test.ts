import assert from "node:assert/strict";
import { describe, it } from "vitest";
import { hitungAkFinal, hitungProyeksiBulanan } from "../src/shared/utils/pak";

describe("hitungProyeksiBulanan", () => {
  it("blueprint §12: Ahli Pertama, PAK awal 100, target 150, predikat campuran → naik dalam tahun", () => {
    // Ahli Pertama koefisien_tahunan = 12.5.
    // Jan–Jun "Sangat Baik" (pengali 1.5) → 12.5/12*1.5 ≈ 1.5625/bln.
    // Jul–Des "Baik" (pengali 1.0) → 12.5/12 ≈ 1.0417/bln.
    const sangatBaik = (12.5 / 12) * 1.5;
    const baik = 12.5 / 12;
    const akBulanan = [...Array(6).fill(sangatBaik), ...Array(6).fill(baik)];

    // Total setahun ≈ 6*1.5625 + 6*1.0417 ≈ 15.625, jadi 100→115.6, belum 150.
    const r1 = hitungProyeksiBulanan({
      nilaiPakAwal: 100,
      akBulanan,
      batasAtas: 150,
    });
    assert.equal(r1.bulanKenaikanPangkat, null);
    assert.ok(r1.pakAkhirTahun > 115 && r1.pakAkhirTahun < 116);

    // Target lebih rendah (110) tercapai di pertengahan tahun.
    const r2 = hitungProyeksiBulanan({
      nilaiPakAwal: 100,
      akBulanan,
      batasAtas: 110,
    });
    assert.notEqual(r2.bulanKenaikanPangkat, null);
    assert.ok((r2.bulanKenaikanPangkat ?? 0) >= 6 && (r2.bulanKenaikanPangkat ?? 0) <= 8);
  });

  it("predikat konstan 'Baik': dari 100 ke 150 tercapai sekitar bulan ke-48", () => {
    // 12.5/12 per bulan; iterasi multi-tahun memakai pakAkhirTahun sebagai awal.
    const baik = 12.5 / 12;
    const akBulanan = Array(12).fill(baik);

    let nilaiPak = 100;
    let totalBulan = 0;
    let found = false;
    for (let tahun = 0; tahun < 6 && !found; tahun++) {
      const r = hitungProyeksiBulanan({
        nilaiPakAwal: nilaiPak,
        akBulanan,
        batasAtas: 150,
      });
      if (r.bulanKenaikanPangkat !== null) {
        totalBulan += r.bulanKenaikanPangkat;
        found = true;
      } else {
        totalBulan += 12;
        nilaiPak = r.pakAkhirTahun;
      }
    }
    assert.ok(found, "harus mencapai target dalam 6 tahun");
    assert.ok(
      totalBulan >= 46 && totalBulan <= 50,
      `diharapkan ~48 bulan, dapat ${totalBulan}`
    );
  });

  it("akBulanan kosong dianggap 0 (tidak melempar)", () => {
    const r = hitungProyeksiBulanan({ nilaiPakAwal: 100, akBulanan: [], batasAtas: 150 });
    assert.equal(r.pakAkhirTahun, 100);
    assert.equal(r.bulanKenaikanPangkat, null);
  });
});

describe("hitungAkFinal", () => {
  it("manual mengalahkan SKP", () => {
    const r = hitungAkFinal({ akManual: 5, koefisienTahunan: 12, pengali: 1.0 });
    assert.equal(r.akFinal, 5);
    assert.equal(r.sumberAk, "MANUAL");
  });

  it("jatuh ke SKP bila tidak ada manual", () => {
    const r = hitungAkFinal({ akManual: null, koefisienTahunan: 12, pengali: 1.5 });
    assert.equal(r.sumberAk, "SKP");
    assert.equal(r.akFinal, 1.5); // 12/12 * 1.5
  });

  it("manual = 0 tetap dianggap manual", () => {
    const r = hitungAkFinal({ akManual: 0, koefisienTahunan: 12, pengali: 1.0 });
    assert.equal(r.akFinal, 0);
    assert.equal(r.sumberAk, "MANUAL");
  });
});
