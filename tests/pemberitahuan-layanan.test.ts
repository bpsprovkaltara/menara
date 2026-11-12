import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import { RingkasanPemberitahuanLayanan } from "@/core/use-cases/layanan/RingkasanPemberitahuanLayanan";
import {
  KAB,
  KONTEKS_KAB_TERBUKA,
  PEMBACA_KOSONG,
  buatFakeGerbangQuery,
  buatFakePembacaQuery,
  buatFakeTiketStore,
  pembaca,
} from "./helpers/layanan-fakes";

function bangun(hitung: { tanggapanUntukPemilik: number; menungguPenjawab: number }) {
  return new RingkasanPemberitahuanLayanan({
    tiket: buatFakeTiketStore([], {}, hitung).store,
    pembaca: buatFakePembacaQuery({
      "ptg-kab": pembaca("ptg-kab", KAB),
      "tanpa-pegawai": PEMBACA_KOSONG,
    }),
    gerbang: buatFakeGerbangQuery({ [KAB]: KONTEKS_KAB_TERBUKA }),
  });
}

describe("RingkasanPemberitahuanLayanan", () => {
  it("menyusun dua item dengan key dan href dari spec §12", async () => {
    const hasil = await bangun({ tanggapanUntukPemilik: 2, menungguPenjawab: 3 }).execute({
      userId: "ptg-kab",
    });
    assert.ok(hasil.ok);
    assert.deepEqual(hasil.value.items, [
      { key: "layanan-tanggapan", label: "2 tiket Anda mendapat tanggapan", count: 2, href: "/layanan" },
      { key: "layanan-antrean", label: "3 tiket menunggu tanggapan Anda", count: 3, href: "/layanan/antrean" },
    ]);
    assert.equal(hasil.value.total, 5);
  });

  it("membuang item bernilai 0", async () => {
    const hasil = await bangun({ tanggapanUntukPemilik: 0, menungguPenjawab: 1 }).execute({
      userId: "ptg-kab",
    });
    assert.ok(hasil.ok);
    assert.deepEqual(hasil.value.items.map((i) => i.key), ["layanan-antrean"]);
    assert.equal(hasil.value.total, 1);
  });

  it("label hanya berisi angka: tidak ada judul, nama, atau nomor", async () => {
    const hasil = await bangun({ tanggapanUntukPemilik: 4, menungguPenjawab: 9 }).execute({
      userId: "ptg-kab",
    });
    assert.ok(hasil.ok);
    for (const item of hasil.value.items) {
      assert.match(item.label, /^\d+ tiket (Anda mendapat tanggapan|menunggu tanggapan Anda)$/);
    }
  });

  it("akun tanpa pegawai: kosong", async () => {
    const hasil = await bangun({ tanggapanUntukPemilik: 5, menungguPenjawab: 5 }).execute({
      userId: "tanpa-pegawai",
    });
    assert.ok(hasil.ok);
    assert.deepEqual(hasil.value, { items: [], total: 0 });
  });
});
