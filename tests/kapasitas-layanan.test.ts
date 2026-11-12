import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import { KapasitasLayanan } from "@/core/use-cases/layanan/KapasitasLayanan";
import {
  KAB,
  KONTEKS_KAB_TERBUKA,
  PROV,
  KONTEKS_PROV_TERBUKA,
  PEMBACA_KOSONG,
  buatFakeGerbangQuery,
  buatFakePembacaQuery,
  pembaca,
} from "./helpers/layanan-fakes";

function bangun(konteksKab: typeof KONTEKS_KAB_TERBUKA | null = KONTEKS_KAB_TERBUKA) {
  return new KapasitasLayanan({
    pembaca: buatFakePembacaQuery({
      pemilik: pembaca("pemilik", KAB),
      "ptg-kab": pembaca("ptg-kab", KAB),
      "admin-prov": pembaca("admin-prov", PROV, { adminProvinsi: true }),
      "kepala-admin": pembaca("kepala-admin", PROV, { adminProvinsi: true, kepalaSatker: true }),
      "ptg-prov": pembaca("ptg-prov", PROV),
      "tanpa-pegawai": PEMBACA_KOSONG,
    }),
    gerbang: buatFakeGerbangQuery({ [KAB]: konteksKab, [PROV]: KONTEKS_PROV_TERBUKA }),
  });
}

async function nilai(uc: KapasitasLayanan, userId: string) {
  const hasil = await uc.execute({ userId });
  assert.ok(hasil.ok);
  return hasil.value;
}

describe("KapasitasLayanan", () => {
  it("petugas satker: antrean boleh, tanpa alasan tertutup", async () => {
    const k = await nilai(bangun(), "ptg-kab");
    assert.equal(k.punyaPegawai, true);
    assert.equal(k.bolehAntrean, true);
    assert.equal(k.alasanTertutup, null);
    assert.equal(k.gerbang?.terbuka, true);
    assert.equal(k.bolehAjukan, true);
  });

  it("pegawai biasa tidak punya antrean", async () => {
    const k = await nilai(bangun(), "pemilik");
    assert.equal(k.bolehAntrean, false);
    assert.equal(k.adminProvinsi, false);
  });

  it("ADMIN provinsi boleh antrean walau bukan petugas", async () => {
    const k = await nilai(bangun(), "admin-prov");
    assert.equal(k.bolehAntrean, true);
    assert.equal(k.adminProvinsi, true);
  });

  it("pembaca tertutup (Kepala) tidak boleh antrean walau ADMIN", async () => {
    const k = await nilai(bangun(), "kepala-admin");
    assert.equal(k.bolehAntrean, false);
    assert.equal(k.adminProvinsi, false);
  });

  it("anggota Tim SDM di provinsi adalah petugas", async () => {
    const k = await nilai(bangun(), "ptg-prov");
    assert.equal(k.bolehAntrean, true);
    assert.equal(k.gerbang?.terbuka, true);
  });

  it("akun tanpa pegawai: tanpa gerbang dan tanpa antrean", async () => {
    const k = await nilai(bangun(), "tanpa-pegawai");
    assert.deepEqual(
      { p: k.punyaPegawai, g: k.gerbang, a: k.alasanTertutup, b: k.bolehAntrean, j: k.bolehAjukan },
      { p: false, g: null, a: null, b: false, j: false },
    );
  });

  it("satker tidak terdata: alasan SATKER_TIDAK_TERDATA", async () => {
    const k = await nilai(bangun(null), "pemilik");
    assert.equal(k.alasanTertutup, "SATKER_TIDAK_TERDATA");
    assert.equal(k.gerbang, null);
    assert.equal(k.bolehAjukan, false);
  });

  it("gerbang tertutup membawa alasannya", async () => {
    const k = await nilai(
      bangun({ ...KONTEKS_KAB_TERBUKA, pemangkuSubbagian: [] }),
      "pemilik",
    );
    assert.equal(k.alasanTertutup, "KEPALA_SUBBAGIAN_KOSONG");
    assert.equal(k.gerbang?.terbuka, false);
    assert.equal(k.bolehAjukan, false);
  });
});
