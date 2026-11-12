import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import { nilaiKelayakanKepala } from "../src/core/services/kelayakan-kepala";
import { StatusPegawai } from "../src/generated/prisma/enums";

const unit = { id: "nnk", jabatanKepalaId: "jab-kepala-kab" };
const layak = { status: StatusPegawai.AKTIF, unitKerjaId: "nnk", jabatanId: "jab-kepala-kab" };

describe("nilaiKelayakanKepala", () => {
  it("layak → tanpa alasan", () => {
    assert.deepEqual(nilaiKelayakanKepala(unit, layak), []);
  });
  it("unit tanpa jabatan kepala", () => {
    assert.deepEqual(
      nilaiKelayakanKepala({ id: "nnk", jabatanKepalaId: null }, layak),
      ["JABATAN_KEPALA_BELUM_DITENTUKAN"]
    );
  });
  it("tidak aktif", () => {
    assert.deepEqual(nilaiKelayakanKepala(unit, { ...layak, status: StatusPegawai.PENSIUN }), ["TIDAK_AKTIF"]);
  });
  it("Kepala Subbagian Umum yang masih tercatat di BPS Nunukan tidak layak memimpin BPS Nunukan", () => {
    assert.deepEqual(
      nilaiKelayakanKepala(unit, { ...layak, jabatanId: "jab-kasubbag" }),
      ["JABATAN_BERBEDA"]
    );
  });
  it("pegawai dari satker lain tidak layak", () => {
    assert.deepEqual(nilaiKelayakanKepala(unit, { ...layak, unitKerjaId: "trk" }), ["UNIT_BERBEDA"]);
  });
  it("mengembalikan semua alasan sekaligus", () => {
    assert.deepEqual(
      nilaiKelayakanKepala(unit, { status: StatusPegawai.PINDAH, unitKerjaId: "trk", jabatanId: null }),
      ["TIDAK_AKTIF", "UNIT_BERBEDA", "JABATAN_BERBEDA"]
    );
  });
});
