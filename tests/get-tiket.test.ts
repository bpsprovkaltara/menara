import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import { NotFoundError } from "@/core/errors/domain-error";
import type { EntriRow } from "@/core/repositories/ITiketStore";
import { GetTiket } from "@/core/use-cases/layanan/GetTiket";
import {
  KAB,
  KONTEKS_KAB_TERBUKA,
  PROV,
  KONTEKS_PROV_TERBUKA,
  buatFakeGerbangQuery,
  buatFakePembacaQuery,
  buatFakeTiketStore,
  pembaca,
  tiketFake,
} from "./helpers/layanan-fakes";

const ENTRI: EntriRow = {
  id: "e1",
  jenis: "PESAN",
  isi: "Halo",
  statusLama: null,
  statusBaru: null,
  createdAt: new Date("2026-10-01T00:00:00Z"),
  pengirim: { pegawaiId: "pemilik", nama: "Pemilik Uji" },
  lampiran: [],
};

function bangun(
  status: "TERBUKA" | "SELESAI" = "TERBUKA",
  konteksKab = KONTEKS_KAB_TERBUKA,
  jalur: "SATKER" | "PROVINSI" = "SATKER",
) {
  const fake = buatFakeTiketStore([tiketFake({ status, jalur })], { "tiket-1": [ENTRI] });
  return new GetTiket({
    tiket: fake.store,
    pembaca: buatFakePembacaQuery({
      pemilik: pembaca("pemilik", KAB),
      "ptg-kab": pembaca("ptg-kab", KAB),
      "admin-prov": pembaca("admin-prov", PROV, { adminProvinsi: true }),
      luar: pembaca("luar", KAB),
    }),
    gerbang: buatFakeGerbangQuery({ [KAB]: konteksKab, [PROV]: KONTEKS_PROV_TERBUKA }),
  });
}

const ambil = (uc: GetTiket, userId: string) => uc.execute({ userId, tiketId: "tiket-1" });

describe("GetTiket", () => {
  it("penjawab: utas bernama pengirim, boleh membalas, transisi SELESAI", async () => {
    const hasil = await ambil(bangun(), "ptg-kab");
    assert.ok(hasil.ok);
    assert.equal(hasil.value.peranSaya, "PENJAWAB");
    assert.deepEqual(hasil.value.utas, [ENTRI]);
    assert.equal(hasil.value.bolehMembalas, true);
    assert.deepEqual(hasil.value.transisi, [{ ke: "SELESAI", catatanWajib: false }]);
    assert.equal(hasil.value.gerbangKosong, false);
  });

  it("pemilik boleh membalas tetapi tidak punya transisi", async () => {
    const hasil = await ambil(bangun(), "pemilik");
    assert.ok(hasil.ok);
    assert.equal(hasil.value.peranSaya, "PEMILIK");
    assert.equal(hasil.value.bolehMembalas, true);
    assert.deepEqual(hasil.value.transisi, []);
  });

  it("ADMIN provinsi pada jalur SATKER hanya membaca", async () => {
    const hasil = await ambil(bangun(), "admin-prov");
    assert.ok(hasil.ok);
    assert.equal(hasil.value.peranSaya, "PEMBACA");
    assert.equal(hasil.value.bolehMembalas, false);
    assert.deepEqual(hasil.value.transisi, []);
  });

  it("tiket SELESAI tidak bisa dibalas dan tanpa transisi", async () => {
    const hasil = await ambil(bangun("SELESAI"), "ptg-kab");
    assert.ok(hasil.ok);
    assert.equal(hasil.value.bolehMembalas, false);
    assert.deepEqual(hasil.value.transisi, []);
  });

  it("gerbang kosong ditandai agar UI menampilkan penjelasan", async () => {
    const hasil = await ambil(bangun("TERBUKA", { ...KONTEKS_KAB_TERBUKA, petugasLayanan: [] }), "pemilik");
    assert.ok(hasil.ok);
    assert.equal(hasil.value.gerbangKosong, true);
  });

  it("gerbang satker kosong tidak memengaruhi tiket jalur PROVINSI (§8.1)", async () => {
    const hasil = await ambil(
      bangun("TERBUKA", { ...KONTEKS_KAB_TERBUKA, petugasLayanan: [] }, "PROVINSI"),
      "pemilik",
    );
    assert.ok(hasil.ok);
    assert.equal(hasil.value.gerbangKosong, false);
  });

  it("orang luar mendapat 404", async () => {
    const hasil = await ambil(bangun(), "luar");
    assert.ok(!hasil.ok && hasil.error instanceof NotFoundError);
  });
});

describe("GetTiket (R2)", () => {
  function bangunTautan() {
    const fake = buatFakeTiketStore([
      tiketFake({ id: "asal" }),
      tiketFake({
        id: "minta",
        laci: "PERMINTAAN",
        jenisPermintaan: "PERUBAHAN_DATA",
        kategoriPerubahanData: "PRESENSI",
        asalTiketId: "asal",
      }),
      // Turunan jalur PROVINSI yang mengecualikan petugas satker: tidak boleh tampil baginya.
      tiketFake({
        id: "minta-prov",
        laci: "PERMINTAAN",
        jenisPermintaan: "PERUBAHAN_DATA",
        kategoriPerubahanData: "PRESENSI",
        asalTiketId: "asal",
        jalur: "PROVINSI",
        dikecualikanPegawaiIds: ["ptg-kab"],
      }),
    ]);
    return new GetTiket({
      tiket: fake.store,
      pembaca: buatFakePembacaQuery({
        pemilik: pembaca("pemilik", KAB),
        "ptg-kab": pembaca("ptg-kab", KAB),
      }),
      gerbang: buatFakeGerbangQuery({ [KAB]: KONTEKS_KAB_TERBUKA }),
    });
  }

  it("tautan asal dan turunan disaring bolehMelihatTiket", async () => {
    const uc = bangunTautan();
    const asal = await uc.execute({ userId: "ptg-kab", tiketId: "asal" });
    assert.ok(asal.ok);
    assert.deepEqual(asal.value.tautan.turunan.map((t) => t.id), ["minta"]);
    assert.equal(asal.value.tautan.asal, null);

    const pemilik = await uc.execute({ userId: "pemilik", tiketId: "asal" });
    assert.ok(pemilik.ok);
    assert.deepEqual(pemilik.value.tautan.turunan.map((t) => t.id), ["minta", "minta-prov"]);

    const minta = await uc.execute({ userId: "ptg-kab", tiketId: "minta" });
    assert.ok(minta.ok);
    assert.equal(minta.value.tautan.asal?.id, "asal");
  });

  it("penjawab permintaan: transisi dengan tanda catatan wajib; pemilik: batalkan", async () => {
    const uc = bangunTautan();
    const ptg = await uc.execute({ userId: "ptg-kab", tiketId: "minta" });
    assert.ok(ptg.ok);
    assert.deepEqual(ptg.value.transisi, [
      { ke: "DIPROSES", catatanWajib: false },
      { ke: "DIKABULKAN", catatanWajib: true },
      { ke: "DITERUSKAN", catatanWajib: true },
      { ke: "DITOLAK", catatanWajib: true },
    ]);
    assert.equal(ptg.value.bolehBukaPermintaan, false);
    const pemilik = await uc.execute({ userId: "pemilik", tiketId: "minta" });
    assert.ok(pemilik.ok);
    assert.deepEqual(pemilik.value.transisi, [{ ke: "DIBATALKAN", catatanWajib: false }]);
  });

  it("bolehBukaPermintaan hanya untuk penjawab konsultasi terbuka", async () => {
    const uc = bangunTautan();
    const ptg = await uc.execute({ userId: "ptg-kab", tiketId: "asal" });
    const pemilik = await uc.execute({ userId: "pemilik", tiketId: "asal" });
    assert.ok(ptg.ok && pemilik.ok);
    assert.equal(ptg.value.bolehBukaPermintaan, true);
    assert.equal(pemilik.value.bolehBukaPermintaan, false);
  });
});
