import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import {
  AuthorizationError,
  ConflictError,
  NotFoundError,
  ValidationError,
} from "@/core/errors/domain-error";
import type { PembacaTiket } from "@/core/services/gerbang-layanan";
import {
  MENGINGAT_BAWAAN,
  MENIMBANG_BAWAAN,
  TEKS_SURAT_TUGAS_DIAJUKAN,
  type SuratTugasRow,
} from "@/core/services/surat-tugas";
import { BuatTiket } from "@/core/use-cases/layanan/BuatTiket";
import { DaftarPegawaiPenerima } from "@/core/use-cases/layanan/DaftarPegawaiPenerima";
import { GetTiket } from "@/core/use-cases/layanan/GetTiket";
import { UbahSuratTugas } from "@/core/use-cases/layanan/UbahSuratTugas";
import {
  KAB,
  KONTEKS_KAB_TERBUKA,
  KONTEKS_PROV_TERBUKA,
  PROV,
  buatFakeGerbangQuery,
  buatFakePembacaQuery,
  buatFakeTiketStore,
  dariRow,
  jam,
  lampiranFake,
  pembaca,
  tiketFake,
} from "./helpers/layanan-fakes";
import { PEG_A, PEG_B, isianSurat } from "./helpers/surat-tugas-fixture";

const KANDIDAT: PembacaTiket = {
  pegawaiId: "ptg-kab",
  adminProvinsi: false,
  superAdmin: false,
  kepalaSatker: false,
  kepalaBagianUmum: false,
};

const PEGAWAI = [
  { pegawaiId: PEG_A, nama: "Ani, S.ST.", nip: "199001012015012001", golongan: "III/b", jabatan: "Statistisi Ahli Muda", unitKerjaNama: "BPS Kota Tarakan" },
  { pegawaiId: PEG_B, nama: "Budi", nip: "199101012016011001", golongan: "III/a", jabatan: "Pranata Komputer", unitKerjaNama: "BPS Provinsi Kalimantan Utara" },
];

const TERSIMPAN: SuratTugasRow = {
  ...isianSurat(),
  menimbang: "menimbang lama",
  mengingat: ["mengingat lama"],
  penerima: [
    { jenis: "PEGAWAI", pegawaiId: PEG_A, nama: "Ani", nomorInduk: "199001012015012001", golongan: "III/b", jabatan: "Statistisi" },
    { jenis: "MITRA", pegawaiId: null, nama: "Mitra Uji", nomorInduk: "7301", golongan: null, jabatan: "Pencacah" },
  ],
};

function bangun(status: "TERBUKA" | "DIPROSES" = "TERBUKA") {
  const fake = buatFakeTiketStore([
    tiketFake({ id: "st", laci: "PERMINTAAN", jenisPermintaan: "SURAT_TUGAS", status }),
    tiketFake({ id: "kon" }),
  ]);
  fake.suratTugas.set("st", dariRow(structuredClone(TERSIMPAN)));
  const deps = {
    tiket: fake.store,
    pembaca: buatFakePembacaQuery(
      {
        pemilik: pembaca("pemilik", KAB),
        "ptg-kab": pembaca("ptg-kab", KAB),
        orang: pembaca("orang", KAB),
        "tanpa-pegawai": pembaca("x", KAB, { pegawaiId: null }),
      },
      [KANDIDAT],
      PEGAWAI,
    ),
    gerbang: buatFakeGerbangQuery({ [KAB]: KONTEKS_KAB_TERBUKA, [PROV]: KONTEKS_PROV_TERBUKA }),
    jam,
  };
  return { deps, fake };
}

const buat = (deps: ReturnType<typeof bangun>["deps"], ubah = {}) =>
  new BuatTiket(deps).execute({
    userId: "pemilik",
    laci: "PERMINTAAN",
    jenisPermintaan: "SURAT_TUGAS",
    uraian: null,
    kirimKeProvinsi: false,
    suratTugas: isianSurat({
      penerima: [
        { jenis: "MITRA", nama: "Mitra Uji", posisi: "Pencacah", sobatId: "7301" },
        { jenis: "PEGAWAI", pegawaiId: PEG_A },
      ],
    }),
    ...ubah,
  });

describe("BuatTiket SURAT_TUGAS", () => {
  it("membuat judul, menyalin bawaan, dan membekukan data pegawai dalam urutan surat", async () => {
    const { deps, fake } = bangun();
    const hasil = await buat(deps);
    assert.equal(hasil.ok, true);
    const dibuat = fake.dibuat[0];
    assert.equal(dibuat.judul, "Surat tugas: Pelatihan Petugas Uji");
    assert.equal(dibuat.uraian, TEKS_SURAT_TUGAS_DIAJUKAN);
    assert.equal(dibuat.suratTugas?.menimbang, MENIMBANG_BAWAAN);
    assert.deepEqual(dibuat.suratTugas?.mengingat, [...MENGINGAT_BAWAAN]);
    assert.deepEqual(dibuat.suratTugas?.penerima, [
      { jenis: "MITRA", pegawaiId: null, nama: "Mitra Uji", nomorInduk: "7301", golongan: null, jabatan: "Pencacah" },
      { jenis: "PEGAWAI", pegawaiId: PEG_A, nama: "Ani, S.ST.", nomorInduk: "199001012015012001", golongan: "III/b", jabatan: "Statistisi Ahli Muda BPS Kota Tarakan" },
    ]);
    // Audit tanpa isi: tidak ada nama, NIP, atau kegiatan.
    assert.deepEqual(dibuat.audit.after, { laci: "PERMINTAAN", jenisPermintaan: "SURAT_TUGAS" });
  });

  it("lampiran undangan tanpa uraian tidak diberi teks pengganti", async () => {
    const { deps, fake } = bangun();
    await buat(deps, { lampiran: [lampiranFake()] });
    assert.equal(fake.dibuat[0].uraian, null);
  });

  it("menolak pegawai tak aktif/tak dikenal dan aturan lintas bidang tanpa menulis", async () => {
    const { deps, fake } = bangun();
    for (const suratTugas of [
      isianSurat({ penerima: [{ jenis: "PEGAWAI", pegawaiId: "cccccccc-cccc-4ccc-8ccc-cccccccccccc" }] }),
      isianSurat({ tanggalSelesai: "2026-01-01" }),
    ]) {
      const hasil = await buat(deps, { suratTugas });
      assert.ok(!hasil.ok && hasil.error instanceof ValidationError);
    }
    assert.equal(fake.dibuat.length, 0);
  });

  it("gerbang layanan tetap berlaku", async () => {
    const { deps, fake } = bangun();
    const hasil = await buat(deps, { userId: "tanpa-pegawai" });
    assert.ok(!hasil.ok && hasil.error instanceof AuthorizationError);
    assert.equal(fake.dibuat.length, 0);
  });
});

describe("UbahSuratTugas", () => {
  const ubah = (deps: ReturnType<typeof bangun>["deps"], userId: string, tiketId = "st") =>
    new UbahSuratTugas(deps).execute({
      userId,
      tiketId,
      suratTugas: isianSurat({ kegiatan: "Rapat Baru", penerima: [{ jenis: "PEGAWAI", pegawaiId: PEG_B }] }),
    });

  it("pemilik mengubah selagi TERBUKA: judul dan penerima baru, audit tanpa isi", async () => {
    const { deps, fake } = bangun();
    assert.equal((await ubah(deps, "pemilik")).ok, true);
    const [tulis] = fake.diubah;
    assert.equal(tulis.judul, "Surat tugas: Rapat Baru");
    assert.equal(tulis.data.penerima[0].nama, "Budi");
    assert.equal("menimbang" in tulis.data, false);
    assert.deepEqual(tulis.audit, { actorUserId: "pemilik", action: "UPDATE", before: null, after: { jenisPermintaan: "SURAT_TUGAS" } });
    assert.equal(fake.suratTugas.get("st")?.menimbang, "menimbang lama");
  });

  it("setelah DIPROSES ditolak 409 tanpa menulis", async () => {
    const { deps, fake } = bangun("DIPROSES");
    const hasil = await ubah(deps, "pemilik");
    assert.ok(!hasil.ok && hasil.error instanceof ConflictError);
    assert.equal(fake.diubah.length, 0);
  });

  it("CAS gagal di store (diproses bersamaan) menjadi 409", async () => {
    const { deps, fake } = bangun();
    const asli = fake.store.ubahSuratTugas;
    fake.store.ubahSuratTugas = async (input) => {
      fake.tiket.get("st")!.status = "DIPROSES";
      return asli(input);
    };
    const hasil = await ubah(deps, "pemilik");
    assert.ok(!hasil.ok && hasil.error instanceof ConflictError);
  });

  it("petugas 403, orang lain 404, tiket bukan surat tugas 404", async () => {
    const { deps, fake } = bangun();
    const petugas = await ubah(deps, "ptg-kab");
    assert.ok(!petugas.ok && petugas.error instanceof AuthorizationError);
    const orang = await ubah(deps, "orang");
    assert.ok(!orang.ok && orang.error instanceof NotFoundError);
    const salah = await ubah(deps, "pemilik", "kon");
    assert.ok(!salah.ok && salah.error instanceof NotFoundError);
    assert.equal(fake.diubah.length, 0);
  });
});

describe("GetTiket surat tugas", () => {
  const muat = async (userId: string, status: "TERBUKA" | "DIPROSES" = "TERBUKA") => {
    const hasil = await new GetTiket(bangun(status).deps).execute({ userId, tiketId: "st" });
    assert.ok(hasil.ok);
    return hasil.value;
  };

  it("petugas melihat semuanya termasuk NIP, tanpa hak ubah", async () => {
    const detail = await muat("ptg-kab");
    assert.equal(detail.suratTugas?.penerima[0].nomorInduk, "199001012015012001");
    assert.equal(detail.bolehUbahSuratTugas, false);
  });

  it("pemilik tidak melihat NIP pegawai yang dipilihnya, tetapi melihat SOBAT ID isiannya", async () => {
    const detail = await muat("pemilik");
    assert.equal(detail.suratTugas?.penerima[0].nomorInduk, null);
    assert.equal(detail.suratTugas?.penerima[1].nomorInduk, "7301");
    assert.equal(detail.bolehUbahSuratTugas, true);
    assert.equal((await muat("pemilik", "DIPROSES")).bolehUbahSuratTugas, false);
  });
});

describe("DaftarPegawaiPenerima", () => {
  it("hanya id, nama, dan unit; akun tanpa pegawai ditolak", async () => {
    const { deps } = bangun();
    const hasil = await new DaftarPegawaiPenerima(deps).execute({ userId: "pemilik" });
    assert.ok(hasil.ok);
    assert.deepEqual(hasil.value[0], { pegawaiId: PEG_A, nama: "Ani, S.ST.", unitKerjaNama: "BPS Kota Tarakan" });
    const tolak = await new DaftarPegawaiPenerima(deps).execute({ userId: "tanpa-pegawai" });
    assert.ok(!tolak.ok && tolak.error instanceof AuthorizationError);
  });
});
