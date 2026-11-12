import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import {
  AuthorizationError,
  ConflictError,
  NotFoundError,
} from "@/core/errors/domain-error";
import type { TiketRow } from "@/core/repositories/ITiketStore";
import { BukaPermintaanDariKonsultasi } from "@/core/use-cases/layanan/BukaPermintaanDariKonsultasi";
import { GetTiket } from "@/core/use-cases/layanan/GetTiket";
import {
  JAM_TETAP,
  KAB,
  KONTEKS_KAB_TERBUKA,
  KONTEKS_PROV_TERBUKA,
  PROV,
  buatFakeGerbangQuery,
  buatFakePembacaQuery,
  buatFakeTiketStore,
  jam,
  pembaca,
  tiketFake,
} from "./helpers/layanan-fakes";

function bangun(asal: Partial<TiketRow> = {}) {
  const fake = buatFakeTiketStore([tiketFake(asal)]);
  const deps = {
    tiket: fake.store,
    pembaca: buatFakePembacaQuery({
      pemilik: pembaca("pemilik", KAB),
      "ptg-kab": pembaca("ptg-kab", KAB),
      "admin-prov": pembaca("admin-prov", PROV, { adminProvinsi: true }),
      luar: pembaca("luar", KAB),
    }),
    gerbang: buatFakeGerbangQuery({ [KAB]: KONTEKS_KAB_TERBUKA, [PROV]: KONTEKS_PROV_TERBUKA }),
    jam,
  };
  return { useCase: new BukaPermintaanDariKonsultasi(deps), getTiket: new GetTiket(deps), fake };
}

const masukan = (userId: string) => ({
  userId,
  tiketId: "tiket-1",
  jenisPermintaan: "PERUBAHAN_DATA" as const,
  kategoriPerubahanData: "PRESENSI" as const,
  judul: "Perbaikan presensi 3 Oktober",
  uraian: "Dinas luar ke Malinau; mohon diteruskan ke Kepala.",
});

describe("BukaPermintaanDariKonsultasi", () => {
  it("penjawab membuka permintaan yang mewarisi pemilik, satker, jalur, dan pengecualian", async () => {
    const { useCase, fake } = bangun({ dikecualikanPegawaiIds: ["x"] });
    const hasil = await useCase.execute(masukan("ptg-kab"));
    assert.ok(hasil.ok);
    const d = fake.dibuat[0];
    assert.equal(d.laci, "PERMINTAAN");
    assert.equal(d.jenisPermintaan, "PERUBAHAN_DATA");
    assert.equal(d.kategoriPerubahanData, "PRESENSI");
    assert.equal(d.pemilikPegawaiId, "pemilik");
    assert.equal(d.dibuatOlehPegawaiId, "ptg-kab");
    assert.equal(d.satkerId, KAB);
    assert.equal(d.jalur, "SATKER");
    assert.deepEqual(d.dikecualikanPegawaiIds, ["x"]);
    assert.equal(d.asalTiketId, "tiket-1");
    assert.equal(d.uraian, "Dinas luar ke Malinau; mohon diteruskan ke Kepala.");
    assert.equal(d.aktivitasPetugasTerakhir, "now");
    assert.equal(d.pada, JAM_TETAP);
    assert.deepEqual(d.audit, {
      actorUserId: "ptg-kab",
      action: "CREATE",
      before: null,
      after: { laci: "PERMINTAAN", jenisPermintaan: "PERUBAHAN_DATA" },
    });
  });

  it("pemilik dan ADMIN provinsi pembaca: 403 AKTOR; orang luar: 404", async () => {
    const { useCase, fake } = bangun();
    for (const userId of ["pemilik", "admin-prov"]) {
      const hasil = await useCase.execute(masukan(userId));
      assert.ok(!hasil.ok && hasil.error instanceof AuthorizationError, userId);
      assert.deepEqual(!hasil.ok && hasil.error.details, { alasan: "AKTOR" });
    }
    const luar = await useCase.execute(masukan("luar"));
    assert.ok(!luar.ok && luar.error instanceof NotFoundError);
    assert.equal(fake.dibuat.length, 0);
  });

  it("asal bukan konsultasi terbuka: 409 ASAL_BUKAN_KONSULTASI_TERBUKA", async () => {
    for (const asal of [
      { status: "SELESAI" as const },
      { laci: "PERMINTAAN" as const, jenisPermintaan: "SALINAN_SK" as const },
    ]) {
      const { useCase, fake } = bangun(asal);
      const hasil = await useCase.execute(masukan("ptg-kab"));
      assert.ok(!hasil.ok && hasil.error instanceof ConflictError);
      assert.deepEqual(!hasil.ok && hasil.error.details, { alasan: "ASAL_BUKAN_KONSULTASI_TERBUKA" });
      assert.equal(fake.dibuat.length, 0);
    }
  });

  it("kebocoran: asal jalur PROVINSI tetap PROVINSI, Kasubbag Umum tidak melihat tiket baru", async () => {
    const { useCase, getTiket } = bangun({ jalur: "PROVINSI", dikecualikanPegawaiIds: ["ptg-kab"] });
    const hasil = await useCase.execute(masukan("admin-prov"));
    assert.ok(hasil.ok);
    const lihat = await getTiket.execute({ userId: "ptg-kab", tiketId: hasil.value.id });
    assert.ok(!lihat.ok && lihat.error instanceof NotFoundError);
    const pemilik = await getTiket.execute({ userId: "pemilik", tiketId: hasil.value.id });
    assert.ok(pemilik.ok && pemilik.value.tiket.jalur === "PROVINSI");
  });
});
