import assert from "node:assert/strict";
import { describe, it } from "vitest";
import {
  AuthorizationError,
  ConflictError,
  NotFoundError,
  ValidationError,
} from "@/core/errors/domain-error";
import { UbahStatusTiket } from "@/core/use-cases/layanan/UbahStatusTiket";
import {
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

function bangun(status: "TERBUKA" | "SELESAI" = "TERBUKA") {
  const fake = buatFakeTiketStore([tiketFake({ status })]);
  const useCase = new UbahStatusTiket({
    tiket: fake.store,
    pembaca: buatFakePembacaQuery({
      pemilik: pembaca("pemilik", KAB),
      "ptg-kab": pembaca("ptg-kab", KAB),
      "admin-prov": pembaca("admin-prov", PROV, { adminProvinsi: true }),
      luar: pembaca("luar", KAB),
    }),
    gerbang: buatFakeGerbangQuery({ [KAB]: KONTEKS_KAB_TERBUKA, [PROV]: KONTEKS_PROV_TERBUKA }),
    jam,
  });
  return { useCase, fake };
}

const selesai = (userId: string, catatan?: string) => ({
  userId,
  tiketId: "tiket-1",
  ke: "SELESAI" as const,
  catatan,
});

describe("UbahStatusTiket (R1)", () => {
  it("penjawab menyelesaikan konsultasi dengan stempel, entri status, dan audit tanpa catatan", async () => {
    const { useCase, fake } = bangun();
    const hasil = await useCase.execute(selesai("ptg-kab", "Sudah dijawab"));
    assert.deepEqual(hasil.ok && hasil.value, { status: "SELESAI" });
    const tulis = fake.tulis[0];
    assert.deepEqual(tulis.entri, {
      jenis: "PERUBAHAN_STATUS",
      isi: "Sudah dijawab",
      statusLama: "TERBUKA",
      statusBaru: "SELESAI",
    });
    assert.deepEqual(tulis.set, {
      menungguPetugasSejak: null,
      aktivitasPetugasTerakhir: "now",
      status: "SELESAI",
      ditutupPada: "now",
    });
    assert.deepEqual(tulis.audit, {
      actorUserId: "ptg-kab",
      action: "STATUS",
      before: { status: "TERBUKA" },
      after: { status: "SELESAI" },
    });
  });

  it("catatan kosong disimpan sebagai null", async () => {
    const { useCase, fake } = bangun();
    await useCase.execute(selesai("ptg-kab"));
    assert.equal(fake.tulis[0].entri.isi, null);
  });

  it("pemilik tidak boleh menandai selesai: 403 AKTOR", async () => {
    const { useCase, fake } = bangun();
    const hasil = await useCase.execute(selesai("pemilik"));
    assert.ok(!hasil.ok && hasil.error instanceof AuthorizationError);
    assert.deepEqual(!hasil.ok && hasil.error.details, { alasan: "AKTOR" });
    assert.equal(fake.tulis.length, 0);
  });

  it("ADMIN provinsi pembaca di jalur SATKER: 403 AKTOR", async () => {
    const { useCase } = bangun();
    const hasil = await useCase.execute(selesai("admin-prov"));
    assert.ok(!hasil.ok && hasil.error instanceof AuthorizationError);
  });

  it("orang luar mendapat 404 seragam", async () => {
    const { useCase } = bangun();
    const hasil = await useCase.execute(selesai("luar"));
    assert.ok(!hasil.ok && hasil.error instanceof NotFoundError);
  });

  it("tiket sudah SELESAI: Conflict TIKET_DITUTUP", async () => {
    const { useCase } = bangun("SELESAI");
    const hasil = await useCase.execute(selesai("ptg-kab"));
    assert.ok(!hasil.ok && hasil.error instanceof ConflictError);
    assert.deepEqual(!hasil.ok && hasil.error.details, { alasan: "TIKET_DITUTUP" });
  });

  it("transisi tidak terdaftar: ValidationError TIDAK_TERDAFTAR", async () => {
    const { useCase } = bangun();
    const hasil = await useCase.execute({
      userId: "ptg-kab",
      tiketId: "tiket-1",
      ke: "TERBUKA" as unknown as "SELESAI",
    });
    assert.ok(!hasil.ok && hasil.error instanceof ValidationError);
    assert.deepEqual(!hasil.ok && hasil.error.details, { alasan: "TIDAK_TERDAFTAR" });
  });

  it("kalah CAS: Conflict STATUS_SUDAH_BERUBAH", async () => {
    const { useCase, fake } = bangun();
    fake.store.tulisPadaTiketTerbuka = async () => null;
    const hasil = await useCase.execute(selesai("ptg-kab"));
    assert.ok(!hasil.ok && hasil.error instanceof ConflictError);
    assert.deepEqual(!hasil.ok && hasil.error.details, { alasan: "STATUS_SUDAH_BERUBAH" });
  });
});
