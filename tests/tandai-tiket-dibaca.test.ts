import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import { NotFoundError } from "@/core/errors/domain-error";
import { TandaiTiketDibaca } from "@/core/use-cases/layanan/TandaiTiketDibaca";
import {
  JAM_TETAP,
  KAB,
  KONTEKS_KAB_TERBUKA,
  buatFakeGerbangQuery,
  buatFakePembacaQuery,
  buatFakeTiketStore,
  jam,
  pembaca,
  tiketFake,
} from "./helpers/layanan-fakes";

function bangun() {
  const fake = buatFakeTiketStore([tiketFake()]);
  const useCase = new TandaiTiketDibaca({
    tiket: fake.store,
    pembaca: buatFakePembacaQuery({
      pemilik: pembaca("pemilik", KAB),
      "ptg-kab": pembaca("ptg-kab", KAB),
      luar: pembaca("luar", KAB),
    }),
    gerbang: buatFakeGerbangQuery({ [KAB]: KONTEKS_KAB_TERBUKA }),
    jam,
  });
  return { useCase, fake };
}

describe("TandaiTiketDibaca", () => {
  it("menulis bacaan atas nama pegawai pembaca dengan jam injeksi", async () => {
    const { useCase, fake } = bangun();
    const hasil = await useCase.execute({ userId: "ptg-kab", tiketId: "tiket-1" });
    assert.equal(hasil.ok, true);
    assert.deepEqual(fake.dibaca, [{ tiketId: "tiket-1", pegawaiId: "ptg-kab", pada: JAM_TETAP }]);
  });

  it("yang tidak berhak mendapat 404 dan store tidak menulis", async () => {
    const { useCase, fake } = bangun();
    const hasil = await useCase.execute({ userId: "luar", tiketId: "tiket-1" });
    assert.ok(!hasil.ok && hasil.error instanceof NotFoundError);
    assert.equal(fake.dibaca.length, 0);
  });
});
