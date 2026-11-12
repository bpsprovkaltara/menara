import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import type { JenisSatker } from "../src/generated/prisma/enums";
import timOrganik from "../prisma/seed-data/tim-organik.json";
import {
  petakanSlotTimOrganik,
  petakanTimOrganik,
  putuskanUpsertTimOrganik,
  type TimOrganikSeedRow,
} from "../prisma/seed-tim-organik";

const fungsiTim = [{ id: "fungsi-umum", kode: "UMUM" }];
const jabatan = [
  { id: "kabag-umum", nama: "Kepala Bagian Umum" },
  { id: "kasubbag-umum", nama: "Kepala Subbagian Umum" },
];

describe("seed tim organik", () => {
  it("memetakan dua tim, cakupan satker, fungsi, dan jabatan ketuanya", () => {
    const hasil = petakanTimOrganik(
      timOrganik as TimOrganikSeedRow[],
      fungsiTim,
      jabatan,
    );

    assert.deepEqual(hasil, [
      {
        kodeEksternal: "92100",
        nama: "Bagian Umum",
        fungsiTimId: "fungsi-umum",
        berlakuPadaJenisSatker: ["PROVINSI"] satisfies JenisSatker[],
        jabatanKetuaId: "kabag-umum",
      },
      {
        kodeEksternal: "92810",
        nama: "Subbagian Umum",
        fungsiTimId: "fungsi-umum",
        berlakuPadaJenisSatker: ["KABUPATEN", "KOTA"] satisfies JenisSatker[],
        jabatanKetuaId: "kasubbag-umum",
      },
    ]);
  });

  it("memblokir nama jabatan ketua yang tidak ada di katalog kanonis", () => {
    const [bagianUmum] = timOrganik as TimOrganikSeedRow[];

    assert.throws(
      () =>
        petakanTimOrganik(
          [{ ...bagianUmum, jabatanKetua: "Jabatan Tidak Dikenal" }],
          fungsiTim,
          jabatan,
        ),
      /jabatan ketua kanonis "Jabatan Tidak Dikenal" tidak ditemukan/i,
    );
  });

  it("memulihkan baris seed deterministik yang soft-deleted", () => {
    assert.deepEqual(
      putuskanUpsertTimOrganik({
        seedId: "seed-92100",
        activeRow: null,
        deterministicRow: { id: "seed-92100" },
      }),
      { action: "update", id: "seed-92100" },
    );
  });

  it("lebih memilih baris aktif untuk kode yang sama daripada seed lama", () => {
    assert.deepEqual(
      putuskanUpsertTimOrganik({
        seedId: "seed-92100",
        activeRow: { id: "manual-active" },
        deterministicRow: { id: "seed-92100" },
      }),
      { action: "update", id: "manual-active" },
    );
  });

  it("membuat baris deterministik hanya bila kedua target tidak ada", () => {
    assert.deepEqual(
      putuskanUpsertTimOrganik({
        seedId: "seed-92100",
        activeRow: null,
        deterministicRow: null,
      }),
      { action: "create", id: "seed-92100" },
    );
  });

  it("menautkan slot KETUA dan ANGGOTA ke setiap tim organik", () => {
    assert.deepEqual(
      petakanSlotTimOrganik(
        [{ id: "tim-bagian" }, { id: "tim-subbagian" }],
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
      ],
    );
  });

  it.each(["KETUA", "ANGGOTA"] as const)(
    "memblokir seed bila slot aktif %s tidak tersedia",
    (kodeHilang) => {
      const katalog = [
        { id: "slot-ketua", kode: "KETUA" },
        { id: "slot-anggota", kode: "ANGGOTA" },
      ].filter((row) => row.kode !== kodeHilang);

      assert.throws(
        () => petakanSlotTimOrganik([{ id: "tim-bagian" }], katalog),
        new RegExp(`jabatan penugasan aktif "${kodeHilang}" tidak ditemukan`, "i"),
      );
    },
  );
});
