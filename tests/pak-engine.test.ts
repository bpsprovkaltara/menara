import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import {
  hitungAkFinal,
  hitungProyeksiBulanan,
  hitungProyeksiMultiTahun,
  cariPeriodeUsulanTerdekat,
} from "../src/shared/utils/pak";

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

describe("hitungProyeksiMultiTahun", () => {
  it("'Baik' konstan 100→150 tercapai ~48 bulan (4 tahun)", () => {
    // Ahli Pertama koefisien_tahunan = 12.5, pengali Baik = 1.0
    const baik = 12.5 / 12;
    const r = hitungProyeksiMultiTahun({
      nilaiPakAwal: 100,
      batasAtas: 150,
      tahunMulai: 2024,
      bulanMulai: 1,
      akPerBulan: () => baik,
    });
    assert.ok(r.naik !== null, "harus mencapai target");
    assert.ok(
      r.totalBulan >= 46 && r.totalBulan <= 50,
      `diharapkan ~48 bulan, dapat ${r.totalBulan}`
    );
    assert.equal(r.naik!.tahun, 2027, "naik di tahun 2027 (mulai 2024)");
  });

  it("berhenti di maxTahun bila batas tidak tercapai", () => {
    const r = hitungProyeksiMultiTahun({
      nilaiPakAwal: 100,
      batasAtas: 9999,
      tahunMulai: 2024,
      bulanMulai: 1,
      akPerBulan: () => 1,
      maxTahun: 2,
    });
    assert.equal(r.naik, null);
    assert.equal(r.proyeksi.length, 24, "harus tepat 24 bulan");
  });

  it("batasAtas null — iterasi sampai maxTahun tanpa berhenti", () => {
    const r = hitungProyeksiMultiTahun({
      nilaiPakAwal: 0,
      batasAtas: null,
      tahunMulai: 2024,
      bulanMulai: 6,
      akPerBulan: () => 1,
      maxTahun: 1,
    });
    assert.equal(r.naik, null);
    assert.equal(r.sisaAk, null);
    assert.equal(r.proyeksi.length, 12);
    // Bulan pertama = Juni 2024, terakhir = Mei 2025
    assert.equal(r.proyeksi[0].tahun, 2024);
    assert.equal(r.proyeksi[0].bulan, 6);
    assert.equal(r.proyeksi[11].tahun, 2025);
    assert.equal(r.proyeksi[11].bulan, 5);
  });

  it("sisaAk = batasAtas - nilaiPak terakhir saat belum tercapai", () => {
    const r = hitungProyeksiMultiTahun({
      nilaiPakAwal: 100,
      batasAtas: 150,
      tahunMulai: 2024,
      bulanMulai: 1,
      akPerBulan: () => 1,
      maxTahun: 1,
    });
    assert.equal(r.naik, null);
    const nilaiAkhir = r.proyeksi[11].nilaiPak;
    assert.ok(
      Math.abs((r.sisaAk ?? 0) - (150 - nilaiAkhir)) < 0.001,
      "sisaAk harus ≈ batasAtas - nilaiAkhir"
    );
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

describe("cariPeriodeUsulanTerdekat", () => {
  const periodes = [
    { id: "1", nama: "Periode Januari", tahun: 2026, bulan: 1 },
    { id: "2", nama: "Periode April",   tahun: 2026, bulan: 4 },
    { id: "3", nama: "Periode Juli",    tahun: 2026, bulan: 7 },
    { id: "4", nama: "Periode Oktober", tahun: 2026, bulan: 10 },
  ];

  it("naik Mei 2026 → picks Juli 2026 (pertama ≥ Mei)", () => {
    const r = cariPeriodeUsulanTerdekat({ tahun: 2026, bulan: 5 }, periodes);
    assert.ok(r !== null);
    assert.equal(r.id, "3");
  });

  it("naik tepat di April 2026 → picks Juli 2026 (strictly-after; same-month is before achievement date)", () => {
    // A2: score > naikScore, bukan >=. Pencapaian AK di bulan-X berarti periode bulan-X
    // sendiri belum bisa dipakai (KP berlaku dari tanggal efektif di bulan itu).
    const r = cariPeriodeUsulanTerdekat({ tahun: 2026, bulan: 4 }, periodes);
    assert.ok(r !== null);
    assert.equal(r.id, "3"); // Juli, bukan April
  });

  it("naik November 2026 → null (tidak ada periode ≥ November 2026)", () => {
    const r = cariPeriodeUsulanTerdekat({ tahun: 2026, bulan: 11 }, periodes);
    assert.equal(r, null);
  });

  it("daftar kosong → null", () => {
    const r = cariPeriodeUsulanTerdekat({ tahun: 2026, bulan: 1 }, []);
    assert.equal(r, null);
  });

  it("order-agnostic — periode tidak harus terurut", () => {
    const shuffled = [periodes[3], periodes[1], periodes[0], periodes[2]];
    const r = cariPeriodeUsulanTerdekat({ tahun: 2026, bulan: 5 }, shuffled);
    assert.ok(r !== null);
    assert.equal(r.id, "3"); // Juli tetap dipilih
  });
});
