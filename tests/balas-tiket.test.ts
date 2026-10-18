import assert from "node:assert/strict";
import { describe, it } from "vitest";
import {
  AuthorizationError,
  ConflictError,
  NotFoundError,
} from "@/core/errors/domain-error";
import { BalasTiket } from "@/core/use-cases/layanan/BalasTiket";
import {
  JAM_TETAP,
  KAB,
  KONTEKS_KAB_TERBUKA,
  PROV,
  KONTEKS_PROV_TERBUKA,
  buatFakeGerbangQuery,
  buatFakePembacaQuery,
  buatFakeTiketStore,
  jam,
  pembaca,
  tiketFake,
} from "./helpers/layanan-fakes";

function bangun(status: "TERBUKA" | "SELESAI" = "TERBUKA", konteksKab = KONTEKS_KAB_TERBUKA) {
  const fake = buatFakeTiketStore([tiketFake({ status })]);
  const useCase = new BalasTiket({
    tiket: fake.store,
    pembaca: buatFakePembacaQuery({
      pemilik: pembaca("pemilik", KAB),
      "ptg-kab": pembaca("ptg-kab", KAB),
      "admin-prov": pembaca("admin-prov", PROV, { adminProvinsi: true }),
      luar: pembaca("luar", KAB),
      "kepala-kab": pembaca("kepala-kab", KAB, { kepalaSatker: true }),
    }),
    gerbang: buatFakeGerbangQuery({ [KAB]: konteksKab, [PROV]: KONTEKS_PROV_TERBUKA }),
    jam,
  });
  return { useCase, fake };
}

const balas = (userId: string) => ({ userId, tiketId: "tiket-1", isi: "Terima kasih." });

describe("BalasTiket", () => {
  it("pemilik membalas: menunggu petugas sejak coalesce, stempel pemilik", async () => {
    const { useCase, fake } = bangun();
    const hasil = await useCase.execute(balas("pemilik"));
    assert.equal(hasil.ok, true);
    assert.equal(fake.tulis.length, 1);
    assert.deepEqual(fake.tulis[0].set, {
      menungguPetugasSejak: "coalesce-now",
      aktivitasPemilikTerakhir: "now",
    });
    assert.equal(fake.tulis[0].penulisPegawaiId, "pemilik");
    assert.deepEqual(fake.tulis[0].entri, { jenis: "PESAN", isi: "Terima kasih." });
    assert.equal(fake.tulis[0].pada, JAM_TETAP);
    assert.equal(fake.tulis[0].audit, undefined);
  });

  it("penjawab membalas: antrean dikosongkan, stempel petugas", async () => {
    const { useCase, fake } = bangun();
    const hasil = await useCase.execute(balas("ptg-kab"));
    assert.equal(hasil.ok, true);
    assert.deepEqual(fake.tulis[0].set, {
      menungguPetugasSejak: null,
      aktivitasPetugasTerakhir: "now",
    });
  });

  it("ADMIN provinsi di jalur SATKER hanya pembaca: 403 AKTOR", async () => {
    const { useCase, fake } = bangun();
    const hasil = await useCase.execute(balas("admin-prov"));
    assert.ok(!hasil.ok && hasil.error instanceof AuthorizationError);
    assert.deepEqual(!hasil.ok && hasil.error.details, { alasan: "AKTOR" });
    assert.equal(fake.tulis.length, 0);
  });

  it("orang luar dan Kepala mendapat 404 seragam", async () => {
    for (const userId of ["luar", "kepala-kab", "tidak-ada"]) {
      const { useCase, fake } = bangun();
      const hasil = await useCase.execute(balas(userId));
      assert.ok(!hasil.ok && hasil.error instanceof NotFoundError, userId);
      assert.equal(!hasil.ok && hasil.error.message, "Tiket tidak ditemukan");
      assert.equal(fake.tulis.length, 0);
    }
  });

  it("tiket SELESAI: Conflict TIKET_DITUTUP", async () => {
    const { useCase, fake } = bangun("SELESAI");
    const hasil = await useCase.execute(balas("pemilik"));
    assert.ok(!hasil.ok && hasil.error instanceof ConflictError);
    assert.deepEqual(!hasil.ok && hasil.error.details, { alasan: "TIKET_DITUTUP" });
    assert.equal(fake.tulis.length, 0);
  });

  it("store mengembalikan null (kalah CAS): Conflict TIKET_DITUTUP", async () => {
    const { useCase, fake } = bangun();
    fake.store.tulisPadaTiketTerbuka = async () => null;
    const hasil = await useCase.execute(balas("pemilik"));
    assert.ok(!hasil.ok && hasil.error instanceof ConflictError);
    assert.deepEqual(!hasil.ok && hasil.error.details, { alasan: "TIKET_DITUTUP" });
  });

  it("pemilik tetap boleh membalas walau gerbang tertutup", async () => {
    const { useCase, fake } = bangun("TERBUKA", { ...KONTEKS_KAB_TERBUKA, pemangkuSubbagian: [] });
    const hasil = await useCase.execute(balas("pemilik"));
    assert.equal(hasil.ok, true);
    assert.equal(fake.tulis.length, 1);
  });
});
