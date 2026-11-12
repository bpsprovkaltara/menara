import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import fungsiTim from "../prisma/seed-data/fungsi-tim.json";
import timOrganik from "../prisma/seed-data/tim-organik.json";
import timSdm from "../prisma/seed-data/tim-sdm.json";
import {
  petakanSlotTimOrganik,
  rencanakanSeedTimSdm,
  type TimSdmSeedRow,
} from "../prisma/seed-tim-organik";
import {
  KODE_EKSTERNAL_SUBBAGIAN_UMUM,
  KODE_EKSTERNAL_TIM_SDM,
  KODE_FUNGSI_TIM_SDM,
} from "../src/core/services/gerbang-layanan";

describe("seed Tim SDM", () => {
  it("fungsi SDM ada di katalog fungsi", () => {
    assert.deepEqual(
      fungsiTim.find((row) => row.kode === KODE_FUNGSI_TIM_SDM),
      { kode: "SDM", nama: "Tim SDM", sortOrder: 80 },
    );
  });

  it("Tim SDM tim fungsi provinsi tanpa jabatan ketua", () => {
    assert.deepEqual(timSdm, {
      kodeEksternal: KODE_EKSTERNAL_TIM_SDM,
      nama: "Tim SDM",
      fungsiTim: KODE_FUNGSI_TIM_SDM,
      berlakuPadaJenisSatker: ["PROVINSI"],
    });
  });

  it("merencanakan data, memilih baris aktif, dan menyertakan Tim SDM dalam slot", () => {
    const rencana = rencanakanSeedTimSdm({
      seedId: "seed-tim-sdm",
      row: timSdm as TimSdmSeedRow,
      fungsiTim: [{ id: "fungsi-sdm", kode: KODE_FUNGSI_TIM_SDM }],
      activeRow: { id: "tim-sdm-aktif" },
      deterministicRow: { id: "seed-tim-sdm" },
      timOrganik: [{ id: "tim-bagian" }, { id: "tim-subbagian" }],
    });

    assert.deepEqual(rencana, {
      data: {
        kodeEksternal: KODE_EKSTERNAL_TIM_SDM,
        nama: "Tim SDM",
        fungsiTimId: "fungsi-sdm",
        berlakuPadaJenisSatker: ["PROVINSI"],
        jabatanKetuaId: null,
      },
      upsert: { action: "update", id: "tim-sdm-aktif" },
      timUntukSlot: [
        { id: "tim-bagian" },
        { id: "tim-subbagian" },
        { id: "tim-sdm-aktif" },
      ],
    });
    assert.deepEqual(
      petakanSlotTimOrganik(
        rencana.timUntukSlot,
        [
          { id: "slot-ketua", kode: "KETUA" },
          { id: "slot-anggota", kode: "ANGGOTA" },
        ],
      ),
      [
        { timKerjaId: "tim-bagian", jabatanPenugasanId: "slot-ketua" },
        { timKerjaId: "tim-bagian", jabatanPenugasanId: "slot-anggota" },
        { timKerjaId: "tim-subbagian", jabatanPenugasanId: "slot-ketua" },
        { timKerjaId: "tim-subbagian", jabatanPenugasanId: "slot-anggota" },
        { timKerjaId: "tim-sdm-aktif", jabatanPenugasanId: "slot-ketua" },
        { timKerjaId: "tim-sdm-aktif", jabatanPenugasanId: "slot-anggota" },
      ],
    );
  });

  it("memulihkan identitas Tim SDM deterministik bila tidak ada baris aktif", () => {
    const rencana = rencanakanSeedTimSdm({
      seedId: "seed-tim-sdm",
      row: timSdm as TimSdmSeedRow,
      fungsiTim: [{ id: "fungsi-sdm", kode: KODE_FUNGSI_TIM_SDM }],
      activeRow: null,
      deterministicRow: { id: "seed-tim-sdm" },
      timOrganik: [],
    });

    assert.deepEqual(rencana.upsert, {
      action: "update",
      id: "seed-tim-sdm",
    });
    assert.deepEqual(rencana.timUntukSlot, [{ id: "seed-tim-sdm" }]);
  });

  it("memblokir rencana seed bila fungsi SDM tidak ditemukan", () => {
    assert.throws(
      () =>
        rencanakanSeedTimSdm({
          seedId: "seed-tim-sdm",
          row: timSdm as TimSdmSeedRow,
          fungsiTim: [],
          activeRow: null,
          deterministicRow: null,
          timOrganik: [],
        }),
      /fungsi tim "SDM" tidak ditemukan/i,
    );
  });

  it("kode tim organik Subbagian Umum cocok dengan konstanta gerbang", () => {
    assert.equal(
      timOrganik.find((row) => row.nama === "Subbagian Umum")?.kodeEksternal,
      KODE_EKSTERNAL_SUBBAGIAN_UMUM,
    );
  });
});
