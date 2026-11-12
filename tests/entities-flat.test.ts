/**
 * Kontrak entity record datar: getter mencerminkan props, toJSON() mengembalikan
 * salinan (bukan referensi ke state internal) dan tidak ada props tanpa getter.
 * Entity dengan perilaku sendiri punya test sendiri.
 */

import { describe, expect, it } from "bun:test";
import { AkBulanan } from "../src/core/entities/AkBulanan";
import { DokumenKepegawaian } from "../src/core/entities/DokumenKepegawaian";
import { KebutuhanPegawai } from "../src/core/entities/KebutuhanPegawai";
import { PenilaianMutasi } from "../src/core/entities/PenilaianMutasi";
import { PenilaianTugasBelajar } from "../src/core/entities/PenilaianTugasBelajar";
import { PeriodeKenaikanPangkat } from "../src/core/entities/PeriodeKenaikanPangkat";
import { ProfilPengembangan } from "../src/core/entities/ProfilPengembangan";
import { RekomendasiKepala } from "../src/core/entities/RekomendasiKepala";
import { RiwayatJabatan } from "../src/core/entities/RiwayatJabatan";
import { SkenarioProyeksi } from "../src/core/entities/SkenarioProyeksi";

interface FlatEntity {
  reconstitute(props: never): object & { toJSON(): Record<string, unknown> };
}

const ENTITIES: Array<[string, FlatEntity]> = [
  ["AkBulanan", AkBulanan as unknown as FlatEntity],
  ["DokumenKepegawaian", DokumenKepegawaian as unknown as FlatEntity],
  ["KebutuhanPegawai", KebutuhanPegawai as unknown as FlatEntity],
  ["PenilaianMutasi", PenilaianMutasi as unknown as FlatEntity],
  ["PenilaianTugasBelajar", PenilaianTugasBelajar as unknown as FlatEntity],
  ["ProfilPengembangan", ProfilPengembangan as unknown as FlatEntity],
  ["RekomendasiKepala", RekomendasiKepala as unknown as FlatEntity],
  ["RiwayatJabatan", RiwayatJabatan as unknown as FlatEntity],
];

/** Nama getter publik instance (tanpa constructor/toJSON). */
function getterNames(entity: FlatEntity): string[] {
  const proto = (entity as unknown as { prototype: object }).prototype;
  return Object.entries(Object.getOwnPropertyDescriptors(proto))
    .filter(([name, d]) => typeof d.get === "function" && name !== "constructor")
    .map(([name]) => name)
    .sort();
}

describe.each(ENTITIES)("entity datar %s", (_name, entity) => {
  const getters = getterNames(entity);
  // Sentinel unik per properti, supaya getter yang tertukar terdeteksi.
  const props = Object.fromEntries(getters.map((g, i) => [g, { sentinel: `${g}-${i}` }]));
  const instance = entity.reconstitute(props as never) as Record<string, unknown> & {
    toJSON(): Record<string, unknown>;
  };

  it("setiap getter mengembalikan nilai props yang sama namanya", () => {
    for (const g of getters) expect(instance[g], g).toBe(props[g]);
  });

  it("toJSON() memuat tepat props yang punya getter", () => {
    expect(Object.keys(instance.toJSON()).sort()).toEqual(getters);
  });

  it("toJSON() mengembalikan salinan; mengubahnya tidak mengubah entity", () => {
    const json = instance.toJSON();
    expect(json).toEqual(props);
    expect(json).not.toBe(instance.toJSON());
    const first = getters[0];
    (json as Record<string, unknown>)[first] = "diubah";
    expect(instance[first]).toBe(props[first]);
  });
});

describe("PeriodeKenaikanPangkat", () => {
  const base = {
    id: "p-1",
    tahun: 2026,
    nama: "Periode April 2026",
    aktif: true,
    catatan: null,
    createdBy: null,
    createdAt: new Date(2026, 0, 1),
    updatedAt: new Date(2026, 0, 1),
  };

  it.each([
    [new Date(2026, 0, 1), 1],
    [new Date(2026, 3, 1), 4],
    [new Date(2026, 11, 31), 12],
  ])("bulan diturunkan dari tanggalEfektif %s → %i (1–12)", (tanggalEfektif, bulan) => {
    expect(PeriodeKenaikanPangkat.reconstitute({ ...base, tanggalEfektif }).bulan).toBe(bulan);
  });

  it("mencerminkan props dan toJSON() adalah salinan", () => {
    const tanggalEfektif = new Date(2026, 3, 1);
    const periode = PeriodeKenaikanPangkat.reconstitute({ ...base, tanggalEfektif });
    expect(periode.aktif).toBe(true);
    expect(periode.tahun).toBe(2026);
    expect(periode.toJSON()).toEqual({ ...base, tanggalEfektif });
    expect(periode.toJSON()).not.toBe(periode.toJSON());
  });
});

describe("SkenarioProyeksi", () => {
  const detail = { id: "d-1", skenarioId: "s-1", tahun: 2026, bulan: 4, predikatSkpId: null, akManual: 1.25 };
  const props = {
    id: "s-1",
    pegawaiId: "pg-1",
    nama: "Skenario Baik",
    jenis: "CUSTOM_BULANAN" as const,
    tahunMulai: 2026,
    bulanMulai: 4,
    predikatAsumsiId: null,
    catatan: null,
    createdBy: "u-1",
    createdAt: new Date(2026, 0, 1),
    updatedAt: new Date(2026, 0, 2),
    details: [detail],
  };

  it("mencerminkan props", () => {
    const skenario = SkenarioProyeksi.reconstitute(props);
    expect(skenario.nama).toBe("Skenario Baik");
    expect(skenario.jenis).toBe("CUSTOM_BULANAN");
    expect(skenario.details).toEqual([detail]);
    expect(skenario.createdBy).toBe("u-1");
  });

  it("toJSON() menyalin array details sehingga perubahan luar tidak bocor ke entity", () => {
    const skenario = SkenarioProyeksi.reconstitute({ ...props, details: [detail] });
    const json = skenario.toJSON();
    json.details.push({ ...detail, id: "d-2" });
    expect(skenario.details).toHaveLength(1);
  });
});
