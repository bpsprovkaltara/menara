/** Fungsi murni di komponen infografis ringkasan (Kenaikan Pangkat, Mutasi). */
import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import { tingkatIntensitas } from "../src/app/(dashboard)/kenaikan-pangkat/kalender-kenaikan";
import { ringkasJenjang } from "../src/app/(dashboard)/kenaikan-pangkat/komposisi-jenjang";
import { persenDariJf } from "../src/app/(dashboard)/kenaikan-pangkat/kp-pipeline";
import { inisial, urutanPodium } from "../src/app/(dashboard)/mutasi/podium";

describe("kalender kenaikan", () => {
  it("lima tingkat intensitas relatif terhadap bulan tersibuk", () => {
    assert.deepEqual([0, 1, 2, 3, 4].map((n) => tingkatIntensitas(n, 4)), [0, 1, 2, 3, 4]);
    assert.equal(tingkatIntensitas(3, 0), 0);
  });
});

describe("komposisi jenjang", () => {
  it("jenjang terbanyak dulu, tanpa jenjang diberi nama", () => {
    assert.deepEqual(
      ringkasJenjang([{ jenjangNama: "Ahli Muda" }, { jenjangNama: "Ahli Pertama" }, { jenjangNama: "Ahli Pertama" }, { jenjangNama: null }]),
      [
        { jenjang: "Ahli Pertama", jumlah: 2 },
        { jenjang: "Ahli Muda", jumlah: 1 },
        { jenjang: "Tanpa jenjang", jumlah: 1 },
      ],
    );
  });
});

describe("tahapan KP", () => {
  it("persen dari total JF, null tanpa JF", () => {
    assert.equal(persenDariJf(3, 8), 38);
    assert.equal(persenDariJf(3, 0), null);
  });
});

describe("podium mutasi", () => {
  it("inisial dua huruf tanpa gelar", () => {
    assert.equal(inisial("Nadya Prameswari, SST"), "NP");
    assert.equal(inisial("Rina"), "R");
    assert.equal(inisial("aulia rahman wijaya, S.ST., M.Si."), "AW");
  });

  it("urutan tampil 2 – 1 – 3, peringkat yang tidak ada dilewati", () => {
    assert.deepEqual(urutanPodium([{ rank: 1 }, { rank: 2 }, { rank: 3 }]).map((b) => b.rank), [2, 1, 3]);
    assert.deepEqual(urutanPodium([{ rank: 1 }, { rank: 2 }]).map((b) => b.rank), [2, 1]);
  });
});
