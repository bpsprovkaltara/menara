import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import { AuthorizationError, ConflictError, ValidationError } from "@/core/errors/domain-error";
import type { PembacaTiket } from "@/core/services/gerbang-layanan";
import { BuatTiket } from "@/core/use-cases/layanan/BuatTiket";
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
  lampiranFake,
  pembaca,
} from "./helpers/layanan-fakes";

const ADMIN_KANDIDAT: PembacaTiket = {
  pegawaiId: "admin-prov",
  adminProvinsi: true,
  superAdmin: false,
  kepalaSatker: false,
  kepalaBagianUmum: false,
};
const PETUGAS_KANDIDAT: PembacaTiket = { ...ADMIN_KANDIDAT, pegawaiId: "ptg-kab", adminProvinsi: false };

function bangun(opsi: { konteksKab?: typeof KONTEKS_KAB_TERBUKA | null; kandidat?: PembacaTiket[] } = {}) {
  const fake = buatFakeTiketStore();
  const pembacaQuery = buatFakePembacaQuery(
    {
      pemilik: pembaca("pemilik", KAB),
      "ptg-kab": pembaca("ptg-kab", KAB),
      "tanpa-pegawai": pembaca("x", KAB, { pegawaiId: null }),
    },
    opsi.kandidat ?? [PETUGAS_KANDIDAT, ADMIN_KANDIDAT],
  );
  const gerbang = buatFakeGerbangQuery({
    [KAB]: opsi.konteksKab === undefined ? KONTEKS_KAB_TERBUKA : opsi.konteksKab,
    [PROV]: KONTEKS_PROV_TERBUKA,
  });
  const useCase = new BuatTiket({ tiket: fake.store, pembaca: pembacaQuery, gerbang, jam });
  return { useCase, fake, pembacaQuery };
}

const masukan = {
  laci: "KONSULTASI" as const,
  judul: "Cara memakai SIPECUT",
  uraian: "Mohon penjelasan.",
  kirimKeProvinsi: false,
};

describe("BuatTiket", () => {
  it("membuat tiket jalur SATKER dengan audit tanpa isi", async () => {
    const { useCase, fake } = bangun();
    const hasil = await useCase.execute({ userId: "pemilik", ...masukan });
    assert.equal(hasil.ok, true);
    assert.equal(fake.dibuat.length, 1);
    const dibuat = fake.dibuat[0];
    assert.equal(dibuat.jalur, "SATKER");
    assert.deepEqual(dibuat.dikecualikanPegawaiIds, []);
    assert.equal(dibuat.pemilikPegawaiId, "pemilik");
    assert.equal(dibuat.dibuatOlehPegawaiId, "pemilik");
    assert.equal(dibuat.satkerId, KAB);
    assert.equal(dibuat.pada, JAM_TETAP);
    assert.deepEqual(dibuat.audit, {
      actorUserId: "pemilik",
      action: "CREATE",
      before: null,
      after: { laci: "KONSULTASI", jenisPermintaan: null },
    });
  });

  it("kirim ke provinsi: jalur PROVINSI dengan snapshot petugas", async () => {
    const { useCase, fake, pembacaQuery } = bangun();
    const hasil = await useCase.execute({ userId: "pemilik", ...masukan, kirimKeProvinsi: true });
    assert.equal(hasil.ok, true);
    assert.equal(fake.dibuat[0].jalur, "PROVINSI");
    assert.deepEqual(fake.dibuat[0].dikecualikanPegawaiIds, ["ptg-kab"]);
    assert.deepEqual(pembacaQuery.dipanggilKandidat, [["ptg-kab"]]);
  });

  it("petugas yang membuat tiket otomatis ke jalur PROVINSI", async () => {
    const { useCase, fake } = bangun();
    const hasil = await useCase.execute({ userId: "ptg-kab", ...masukan });
    assert.equal(hasil.ok, true);
    assert.equal(fake.dibuat[0].jalur, "PROVINSI");
    assert.deepEqual(fake.dibuat[0].dikecualikanPegawaiIds, ["ptg-kab"]);
  });

  it("akun tanpa pegawai ditolak dan store tidak dipanggil", async () => {
    const { useCase, fake } = bangun();
    const hasil = await useCase.execute({ userId: "tanpa-pegawai", ...masukan });
    assert.equal(hasil.ok, false);
    assert.ok(!hasil.ok && hasil.error instanceof AuthorizationError);
    assert.equal(fake.dibuat.length, 0);
  });

  it("gerbang tertutup: Conflict dengan alasan, store tidak dipanggil", async () => {
    const { useCase, fake } = bangun({
      konteksKab: { ...KONTEKS_KAB_TERBUKA, petugasLayanan: [] },
    });
    const hasil = await useCase.execute({ userId: "pemilik", ...masukan });
    assert.ok(!hasil.ok && hasil.error instanceof ConflictError);
    assert.deepEqual(!hasil.ok && hasil.error.details, { alasan: "PETUGAS_KOSONG" });
    assert.equal(fake.dibuat.length, 0);
  });

  it("satker tidak terdata: Conflict SATKER_TIDAK_TERDATA", async () => {
    const { useCase, fake } = bangun({ konteksKab: null });
    const hasil = await useCase.execute({ userId: "pemilik", ...masukan });
    assert.ok(!hasil.ok && hasil.error instanceof ConflictError);
    assert.deepEqual(!hasil.ok && hasil.error.details, { alasan: "SATKER_TIDAK_TERDATA" });
    assert.equal(fake.dibuat.length, 0);
  });

  it("tanpa penjawab: LAYANAN_BELUM_DAPAT_MENJAWAB dan store tidak dipanggil", async () => {
    const { useCase, fake } = bangun({ kandidat: [] });
    const hasil = await useCase.execute({ userId: "pemilik", ...masukan, kirimKeProvinsi: true });
    assert.ok(!hasil.ok && hasil.error instanceof ConflictError);
    assert.deepEqual(!hasil.ok && hasil.error.details, { alasan: "LAYANAN_BELUM_DAPAT_MENJAWAB" });
    assert.equal(fake.dibuat.length, 0);
  });

  it("jalur PROVINSI tanpa ADMIN yang bisa menjawab ditolak walau petugas ada", async () => {
    const { useCase } = bangun({ kandidat: [PETUGAS_KANDIDAT] });
    const hasil = await useCase.execute({ userId: "pemilik", ...masukan, kirimKeProvinsi: true });
    assert.ok(!hasil.ok && hasil.error instanceof ConflictError);
  });

  it("pesan pembuka hanya-lampiran sah; lampiran diteruskan ke store", async () => {
    const { useCase, fake } = bangun();
    const l = lampiranFake();
    const hasil = await useCase.execute({ userId: "pemilik", ...masukan, uraian: null, lampiran: [l] });
    assert.equal(hasil.ok, true);
    assert.equal(fake.dibuat[0].uraian, null);
    assert.deepEqual(fake.dibuat[0].lampiran, [l]);
  });

  it("tanpa lampiran, store menerima daftar kosong", async () => {
    const { useCase, fake } = bangun();
    await useCase.execute({ userId: "pemilik", ...masukan });
    assert.deepEqual(fake.dibuat[0].lampiran, []);
  });

  it("tanpa teks dan tanpa lampiran: PESAN_KOSONG, store tidak dipanggil", async () => {
    const { useCase, fake } = bangun();
    const hasil = await useCase.execute({ userId: "pemilik", ...masukan, uraian: null });
    assert.ok(!hasil.ok && hasil.error instanceof ValidationError);
    assert.deepEqual(!hasil.ok && hasil.error.details, { alasan: "PESAN_KOSONG" });
    assert.equal(fake.dibuat.length, 0);
  });

  it("lebih dari 3 lampiran: LAMPIRAN_TERLALU_BANYAK, store tidak dipanggil", async () => {
    const { useCase, fake } = bangun();
    const hasil = await useCase.execute({
      userId: "pemilik",
      ...masukan,
      lampiran: [lampiranFake(), lampiranFake(), lampiranFake(), lampiranFake()],
    });
    assert.deepEqual(!hasil.ok && hasil.error.details, { alasan: "LAMPIRAN_TERLALU_BANYAK" });
    assert.equal(fake.dibuat.length, 0);
  });
});

describe("BuatTiket (R2 permintaan)", () => {
  it("PERUBAHAN_DATA: jenis dan kategori ke store, audit hanya laci dan jenis", async () => {
    const { useCase, fake } = bangun();
    const hasil = await useCase.execute({
      userId: "pemilik",
      ...masukan,
      laci: "PERMINTAAN",
      jenisPermintaan: "PERUBAHAN_DATA",
      kategoriPerubahanData: "PRESENSI",
    });
    assert.equal(hasil.ok, true);
    const dibuat = fake.dibuat[0];
    assert.equal(dibuat.laci, "PERMINTAAN");
    assert.equal(dibuat.jenisPermintaan, "PERUBAHAN_DATA");
    assert.equal(dibuat.kategoriPerubahanData, "PRESENSI");
    assert.equal(dibuat.asalTiketId, null);
    assert.equal(dibuat.aktivitasPetugasTerakhir, undefined);
    assert.deepEqual(dibuat.audit.after, { laci: "PERMINTAAN", jenisPermintaan: "PERUBAHAN_DATA" });
  });

  it("PERMINTAAN_SK: tersimpan tanpa kategori", async () => {
    const { useCase, fake } = bangun();
    await useCase.execute({
      userId: "pemilik",
      ...masukan,
      laci: "PERMINTAAN",
      jenisPermintaan: "PERMINTAAN_SK",
    });
    assert.equal(fake.dibuat[0].jenisPermintaan, "PERMINTAAN_SK");
    assert.equal(fake.dibuat[0].kategoriPerubahanData, null);
  });
  it("SALINAN_SK: tanpa kategori", async () => {
    const { useCase, fake } = bangun();
    await useCase.execute({
      userId: "pemilik",
      ...masukan,
      laci: "PERMINTAAN",
      jenisPermintaan: "SALINAN_SK",
    });
    assert.equal(fake.dibuat[0].jenisPermintaan, "SALINAN_SK");
    assert.equal(fake.dibuat[0].kategoriPerubahanData, null);
  });

  it("konsultasi: jenis dan kategori null", async () => {
    const { useCase, fake } = bangun();
    await useCase.execute({ userId: "pemilik", ...masukan });
    assert.equal(fake.dibuat[0].jenisPermintaan, null);
    assert.equal(fake.dibuat[0].kategoriPerubahanData, null);
  });

  // eslint-disable-next-line vitest/expect-expect -- test tingkat tipe: `bun run typecheck` gagal bila @ts-expect-error di bawah tak lagi error
  it("PERUBAHAN_DATA tanpa kategori tidak bisa ditulis (tipe)", () => {
    const { useCase } = bangun();
    // @ts-expect-error kategoriPerubahanData wajib untuk PERUBAHAN_DATA
    void useCase.execute({ userId: "pemilik", ...masukan, laci: "PERMINTAAN", jenisPermintaan: "PERUBAHAN_DATA" });
  });
});
