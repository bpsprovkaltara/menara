import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import {
  AuthorizationError,
  ConflictError,
  NotFoundError,
  ValidationError,
} from "@/core/errors/domain-error";
import type { EntriRow } from "@/core/repositories/ITiketStore";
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

function bangunPermintaan(
  jenis: "PERUBAHAN_DATA" | "SALINAN_SK" | "PERMINTAAN_SK",
  utas: EntriRow[] = [],
) {
  const fake = buatFakeTiketStore(
    [
      tiketFake({
        laci: "PERMINTAAN",
        jenisPermintaan: jenis,
        kategoriPerubahanData: jenis === "PERUBAHAN_DATA" ? "PRESENSI" : null,
      }),
    ],
    { "tiket-1": utas },
  );
  const useCase = new UbahStatusTiket({
    tiket: fake.store,
    pembaca: buatFakePembacaQuery({
      pemilik: pembaca("pemilik", KAB),
      "ptg-kab": pembaca("ptg-kab", KAB),
    }),
    gerbang: buatFakeGerbangQuery({ [KAB]: KONTEKS_KAB_TERBUKA }),
    jam,
  });
  return { useCase, fake };
}

const entriBerlampiran = (pengirim: string): EntriRow => ({
  id: `e-${pengirim}`,
  jenis: "PESAN",
  isi: null,
  statusLama: null,
  statusBaru: null,
  createdAt: new Date(),
  pengirim: { pegawaiId: pengirim, nama: pengirim },
  lampiran: [{ id: "l1", namaTampil: "sk.pdf", mimeType: "application/pdf", ukuran: 5 }],
});

describe("UbahStatusTiket (R2 permintaan)", () => {
  it("penjawab meneruskan perubahan data: catatan di entri, stempel petugas, status akhir", async () => {
    const { useCase, fake } = bangunPermintaan("PERUBAHAN_DATA");
    const hasil = await useCase.execute({
      userId: "ptg-kab",
      tiketId: "tiket-1",
      ke: "DITERUSKAN",
      catatan: "Diteruskan ke Kepala lewat aplikasi presensi",
    });
    assert.deepEqual(hasil.ok && hasil.value, { status: "DITERUSKAN" });
    assert.equal(fake.tulis[0].entri.isi, "Diteruskan ke Kepala lewat aplikasi presensi");
    assert.deepEqual(fake.tulis[0].set, {
      menungguPetugasSejak: null,
      aktivitasPetugasTerakhir: "now",
      status: "DITERUSKAN",
      ditutupPada: "now",
    });
  });

  it("DIKABULKAN perubahan data tanpa catatan: 400 CATATAN_WAJIB", async () => {
    const { useCase, fake } = bangunPermintaan("PERUBAHAN_DATA");
    const hasil = await useCase.execute({ userId: "ptg-kab", tiketId: "tiket-1", ke: "DIKABULKAN" });
    assert.ok(!hasil.ok && hasil.error instanceof ValidationError);
    assert.deepEqual(!hasil.ok && hasil.error.details, { alasan: "CATATAN_WAJIB" });
    assert.equal(fake.tulis.length, 0);
  });

  it("pemilik membatalkan: stempel pemilik, bukan petugas (spec §7.4)", async () => {
    const { useCase, fake } = bangunPermintaan("PERUBAHAN_DATA");
    const hasil = await useCase.execute({ userId: "pemilik", tiketId: "tiket-1", ke: "DIBATALKAN" });
    assert.deepEqual(hasil.ok && hasil.value, { status: "DIBATALKAN" });
    assert.deepEqual(fake.tulis[0].set, {
      menungguPetugasSejak: null,
      aktivitasPemilikTerakhir: "now",
      status: "DIBATALKAN",
      ditutupPada: "now",
    });
    assert.equal(fake.tulis[0].beriTahuPemilik, false);
  });

  it("penjawab tidak boleh membatalkan: 403 AKTOR", async () => {
    const { useCase } = bangunPermintaan("PERUBAHAN_DATA");
    const hasil = await useCase.execute({ userId: "ptg-kab", tiketId: "tiket-1", ke: "DIBATALKAN" });
    assert.ok(!hasil.ok && hasil.error instanceof AuthorizationError);
  });

  it("SALINAN_SK dikabulkan tanpa lampiran petugas: 400 LAMPIRAN_PETUGAS_WAJIB", async () => {
    // Lampiran dari pemilik tidak dihitung.
    const { useCase, fake } = bangunPermintaan("SALINAN_SK", [entriBerlampiran("pemilik")]);
    const hasil = await useCase.execute({ userId: "ptg-kab", tiketId: "tiket-1", ke: "DIKABULKAN" });
    assert.ok(!hasil.ok && hasil.error instanceof ValidationError);
    assert.deepEqual(!hasil.ok && hasil.error.details, { alasan: "LAMPIRAN_PETUGAS_WAJIB" });
    assert.equal(fake.tulis.length, 0);
  });

  it("SALINAN_SK dikabulkan setelah petugas melampirkan salinan, tanpa catatan", async () => {
    const { useCase } = bangunPermintaan("SALINAN_SK", [entriBerlampiran("ptg-kab")]);
    const hasil = await useCase.execute({ userId: "ptg-kab", tiketId: "tiket-1", ke: "DIKABULKAN" });
    assert.deepEqual(hasil.ok && hasil.value, { status: "DIKABULKAN" });
  });
});

describe("UbahStatusTiket (PERMINTAAN_SK)", () => {
  it("dikabulkan tanpa lampiran petugas: 400; dengan lampiran petugas: lolos", async () => {
    const tanpa = bangunPermintaan("PERMINTAAN_SK", [entriBerlampiran("pemilik")]);
    const gagal = await tanpa.useCase.execute({ userId: "ptg-kab", tiketId: "tiket-1", ke: "DIKABULKAN" });
    assert.ok(!gagal.ok && gagal.error instanceof ValidationError);
    assert.deepEqual(!gagal.ok && gagal.error.details, { alasan: "LAMPIRAN_PETUGAS_WAJIB" });
    const dengan = bangunPermintaan("PERMINTAAN_SK", [entriBerlampiran("ptg-kab")]);
    const lolos = await dengan.useCase.execute({ userId: "ptg-kab", tiketId: "tiket-1", ke: "DIKABULKAN" });
    assert.deepEqual(lolos.ok && lolos.value, { status: "DIKABULKAN" });
  });
});
describe("UbahStatusTiket (DIPROSES)", () => {
  const proses = (userId = "ptg-kab") => ({ userId, tiketId: "tiket-1", ke: "DIPROSES" as const });

  it("penjawab memproses: tiket tetap terbuka, entri status, stempel petugas", async () => {
    const { useCase, fake } = bangunPermintaan("SALINAN_SK");
    const hasil = await useCase.execute(proses());
    assert.deepEqual(hasil.ok && hasil.value, { status: "DIPROSES" });
    assert.deepEqual(fake.tulis[0].entri, {
      jenis: "PERUBAHAN_STATUS",
      isi: null,
      statusLama: "TERBUKA",
      statusBaru: "DIPROSES",
    });
    assert.deepEqual(fake.tulis[0].set, {
      menungguPetugasSejak: null,
      aktivitasPetugasTerakhir: "now",
      status: "DIPROSES",
    });
  });

  it("status akhir dari DIPROSES menutup tiket", async () => {
    const { useCase, fake } = bangunPermintaan("PERUBAHAN_DATA");
    fake.tiket.get("tiket-1")!.status = "DIPROSES";
    const hasil = await useCase.execute({ userId: "ptg-kab", tiketId: "tiket-1", ke: "DITOLAK", catatan: "Bukan wewenang" });
    assert.deepEqual(hasil.ok && hasil.value, { status: "DITOLAK" });
    assert.deepEqual(fake.tulis[0].entri, {
      jenis: "PERUBAHAN_STATUS",
      isi: "Bukan wewenang",
      statusLama: "DIPROSES",
      statusBaru: "DITOLAK",
    });
    assert.equal(fake.tulis[0].set.ditutupPada, "now");
  });

  it("pemilik tidak dapat membatalkan setelah diproses", async () => {
    const { useCase, fake } = bangunPermintaan("PERUBAHAN_DATA");
    fake.tiket.get("tiket-1")!.status = "DIPROSES";
    const hasil = await useCase.execute({ userId: "pemilik", tiketId: "tiket-1", ke: "DIBATALKAN" });
    assert.ok(!hasil.ok && hasil.error instanceof ValidationError);
    assert.deepEqual(!hasil.ok && hasil.error.details, { alasan: "TIDAK_TERDAFTAR" });
    assert.equal(fake.tulis.length, 0);
  });

  it("batal dari bacaan TERBUKA yang basi kalah CAS bila tiket sudah DIPROSES", async () => {
    const { useCase, fake } = bangunPermintaan("PERUBAHAN_DATA");
    const asli = fake.tiket.get("tiket-1")!;
    fake.store.cariTiket = async () => ({ ...asli, status: "TERBUKA" });
    asli.status = "DIPROSES";
    const hasil = await useCase.execute({ userId: "pemilik", tiketId: "tiket-1", ke: "DIBATALKAN" });
    assert.ok(!hasil.ok && hasil.error instanceof ConflictError);
    assert.deepEqual(!hasil.ok && hasil.error.details, { alasan: "STATUS_SUDAH_BERUBAH" });
    assert.equal(asli.status, "DIPROSES");
  });
});
