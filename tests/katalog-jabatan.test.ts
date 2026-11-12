import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import {
  BuatJabatan,
  HapusAliasJabatan,
  TambahAliasJabatan,
  TetapkanPenggantiJabatan,
  UbahAktifJabatan,
} from "../src/core/use-cases/jabatan/KatalogJabatan";
import type { IKatalogJabatanStore } from "../src/core/repositories/IKatalogJabatanStore";

type Fake = Record<string, unknown>;
const asStore = (fake: Fake) => fake as unknown as IKatalogJabatanStore;

describe("buat jabatan", () => {
  it("menolak teks yang bukan nama jabatan", async () => {
    const useCase = new BuatJabatan(asStore({}));
    const hasil = await useCase.execute({ nama: "Staf Subbagian Umum" });
    assert.equal(hasil.ok, false);
    if (hasil.ok) return;
    assert.match(hasil.error.message, /bukan nama jabatan/i);
  });

  it("menolak nama yang sudah ada di katalog", async () => {
    const useCase = new BuatJabatan(
      asStore({ findJabatanByNama: async () => ({ id: "j1" }) })
    );
    const hasil = await useCase.execute({ nama: "Statistisi Ahli Pertama" });
    assert.equal(hasil.ok, false);
    if (hasil.ok) return;
    assert.match(hasil.error.message, /sudah ada/i);
  });

  it("menormalkan nama bersufiks unit dan membuat alias kanonisnya", async () => {
    const dibuat: Array<Record<string, unknown>> = [];
    const useCase = new BuatJabatan(
      asStore({
        findJabatanByNama: async () => null,
        findJenjangIdByNama: async () => ({ id: "jenjang-pertama" }),
        insertJabatanDenganAlias: async (input: Record<string, unknown>) => {
          dibuat.push(input);
          return { id: "j-baru" };
        },
      })
    );

    const hasil = await useCase.execute({
      nama: "Statistisi Ahli Pertama BPS Kabupaten/Kota",
    });
    assert.equal(hasil.ok, true);
    assert.deepEqual(dibuat[0], {
      nama: "Statistisi Ahli Pertama",
      rumpun: "Statistisi",
      jenisJabatan: "FUNGSIONAL",
      jenjangJabatanId: "jenjang-pertama",
      pimpinanUnit: false,
      aliasKanonis: "statistisi ahli pertama",
    });
  });

  it("menurunkan pimpinanUnit untuk kepala Bagian/Subbagian", async () => {
    const dibuat: Array<Record<string, unknown>> = [];
    const useCase = new BuatJabatan(
      asStore({
        findJabatanByNama: async () => null,
        findJenjangIdByNama: async () => null,
        insertJabatanDenganAlias: async (input: Record<string, unknown>) => {
          dibuat.push(input);
          return { id: "j-baru" };
        },
      })
    );

    const hasil = await useCase.execute({ nama: "Kepala Subbagian Umum" });
    assert.equal(hasil.ok, true);
    assert.equal(dibuat[0].pimpinanUnit, true);
  });

  it("menghormati koreksi manual atas pimpinanUnit", async () => {
    const dibuat: Array<Record<string, unknown>> = [];
    const useCase = new BuatJabatan(
      asStore({
        findJabatanByNama: async () => null,
        findJenjangIdByNama: async () => null,
        insertJabatanDenganAlias: async (input: Record<string, unknown>) => {
          dibuat.push(input);
          return { id: "j-baru" };
        },
      })
    );

    const hasil = await useCase.execute({
      nama: "Kepala Bagian Umum",
      pimpinanUnit: false,
    });
    assert.equal(hasil.ok, true);
    assert.equal(dibuat[0].pimpinanUnit, false);
  });
});

describe("nonaktifkan jabatan", () => {
  it("ditolak bila masih dipakai formasi, dengan menyebut satkernya", async () => {
    const useCase = new UbahAktifJabatan(
      asStore({
        findPemakaianJabatan: async () => ({
          id: "j1",
          nama: "Statistisi Ahli Pertama",
          satkerPemakai: [
            "BPS Kabupaten Malinau",
            "BPS Kota Tarakan",
          ],
          jumlahFormasi: 2,
        }),
      })
    );
    const hasil = await useCase.execute("j1", false);
    assert.equal(hasil.ok, false);
    if (hasil.ok) return;
    assert.match(hasil.error.message, /BPS Kabupaten Malinau/);
    assert.match(hasil.error.message, /BPS Kota Tarakan/);
  });

  it("berhasil bila tidak ada formasi yang memakainya", async () => {
    let tersimpan: { id: string; aktif: boolean } | null = null;
    const useCase = new UbahAktifJabatan(
      asStore({
        findPemakaianJabatan: async () => ({
          id: "j1",
          nama: "Statistisi Ahli Utama",
          satkerPemakai: [],
          jumlahFormasi: 0,
        }),
        setAktifJabatan: async (id: string, aktif: boolean) => {
          tersimpan = { id, aktif };
          return { id, aktif };
        },
      })
    );
    const hasil = await useCase.execute("j1", false);
    assert.equal(hasil.ok, true);
    assert.deepEqual(tersimpan, { id: "j1", aktif: false });
  });

  it("melaporkan NotFound untuk id yang tidak ada", async () => {
    const useCase = new UbahAktifJabatan(
      asStore({ findPemakaianJabatan: async () => null })
    );
    const hasil = await useCase.execute("hilang", true);
    assert.equal(hasil.ok, false);
  });
});

describe("alias jabatan", () => {
  it("menolak alias yang sudah menunjuk jabatan lain", async () => {
    const useCase = new TambahAliasJabatan(
      asStore({
        findJabatanById: async () => ({ id: "j1" }),
        findAliasRefByAlias: async () => ({
          jabatan: { nama: "Pranata Komputer Terampil" },
        }),
      })
    );
    const hasil = await useCase.execute("j1", "Pranata Komputer Trampil");
    assert.equal(hasil.ok, false);
    if (hasil.ok) return;
    assert.match(hasil.error.message, /Pranata Komputer Terampil/);
  });

  it("menyimpan alias dalam bentuk yang sudah dinormalkan", async () => {
    let tersimpan: Record<string, unknown> | null = null;
    const useCase = new TambahAliasJabatan(
      asStore({
        findJabatanById: async () => ({ id: "j1" }),
        findAliasRefByAlias: async () => null,
        insertAlias: async (input: Record<string, unknown>) => {
          tersimpan = input;
          return { id: "a1", alias: input.alias };
        },
      })
    );
    const hasil = await useCase.execute(
      "j1",
      "  Analis  Pengelolaan Keuangan APBN Ahli Muda  "
    );
    assert.equal(hasil.ok, true);
    assert.deepEqual(tersimpan, {
      jabatanId: "j1",
      alias: "analis pengelolaan keuangan apbn ahli muda",
      sumber: "manual",
    });
  });

  it("menolak menghapus alias yang merupakan bentuk kanonis jabatannya", async () => {
    const useCase = new HapusAliasJabatan(
      asStore({
        findAliasById: async () => ({
          alias: "statistisi ahli pertama",
          jabatan: { nama: "Statistisi Ahli Pertama" },
        }),
      })
    );
    const hasil = await useCase.execute("a1");
    assert.equal(hasil.ok, false);
    if (hasil.ok) return;
    assert.match(hasil.error.message, /kanonis/i);
  });

  it("menghapus alias tambahan", async () => {
    let terhapus: string | null = null;
    const useCase = new HapusAliasJabatan(
      asStore({
        findAliasById: async () => ({
          alias: "statistisi ahli pertama bps provinsi",
          jabatan: { nama: "Statistisi Ahli Pertama" },
        }),
        deleteAliasById: async (aliasId: string) => {
          terhapus = aliasId;
        },
      })
    );
    const hasil = await useCase.execute("a1");
    assert.equal(hasil.ok, true);
    assert.equal(terhapus, "a1");
  });
});

describe("tetapkan pengganti jabatan", () => {
  const katalog: Record<string, { id: string; nama: string; aktif: boolean; digantikanOlehId: string | null }> = {
    lama: { id: "lama", nama: "Pengolah Data", aktif: false, digantikanOlehId: null },
    baru: { id: "baru", nama: "Pengolah Data dan Informasi", aktif: true, digantikanOlehId: null },
    nonaktif: { id: "nonaktif", nama: "Pengadministrasi Data", aktif: false, digantikanOlehId: null },
  };

  const storeKatalog = (tersimpan: Array<[string, string | null]>) =>
    asStore({
      findJabatanUntukPengganti: async (id: string) => katalog[id] ?? null,
      setPenggantiJabatan: async (id: string, penggantiId: string | null) => {
        tersimpan.push([id, penggantiId]);
        return { id, digantikanOlehId: penggantiId };
      },
    });

  it("menolak jabatan yang menunjuk dirinya sendiri", async () => {
    const hasil = await new TetapkanPenggantiJabatan(storeKatalog([])).execute(
      "lama",
      "lama"
    );
    assert.equal(hasil.ok, false);
    if (hasil.ok) return;
    assert.match(hasil.error.message, /dirinya sendiri/i);
  });

  it("menolak pengganti yang sudah nonaktif", async () => {
    const hasil = await new TetapkanPenggantiJabatan(storeKatalog([])).execute(
      "lama",
      "nonaktif"
    );
    assert.equal(hasil.ok, false);
    if (hasil.ok) return;
    assert.match(hasil.error.message, /masih aktif/i);
  });

  it("menolak rantai yang melingkar", async () => {
    const melingkar = asStore({
      findJabatanUntukPengganti: async (id: string) =>
        ({
          a: { id: "a", nama: "A", aktif: true, digantikanOlehId: "b" },
          b: { id: "b", nama: "B", aktif: true, digantikanOlehId: "a" },
        })[id] ?? null,
      setPenggantiJabatan: async () => ({ id: "a", digantikanOlehId: "b" }),
    });

    const hasil = await new TetapkanPenggantiJabatan(melingkar).execute("a", "b");
    assert.equal(hasil.ok, false);
    if (hasil.ok) return;
    assert.match(hasil.error.message, /melingkar/i);
  });

  it("menerima peleburan: dua jabatan lama menunjuk satu pengganti", async () => {
    const tersimpan: Array<[string, string | null]> = [];
    const store = storeKatalog(tersimpan);
    assert.equal((await new TetapkanPenggantiJabatan(store).execute("lama", "baru")).ok, true);
    assert.equal((await new TetapkanPenggantiJabatan(store).execute("nonaktif", "baru")).ok, true);
    assert.deepEqual(tersimpan, [
      ["lama", "baru"],
      ["nonaktif", "baru"],
    ]);
  });

  it("melepas tautan bila pengganti dikosongkan", async () => {
    const tersimpan: Array<[string, string | null]> = [];
    const hasil = await new TetapkanPenggantiJabatan(storeKatalog(tersimpan)).execute(
      "lama",
      null
    );
    assert.equal(hasil.ok, true);
    assert.deepEqual(tersimpan, [["lama", null]]);
  });

  it("menolak jabatan yang tidak ada", async () => {
    const hasil = await new TetapkanPenggantiJabatan(storeKatalog([])).execute(
      "entah",
      "baru"
    );
    assert.equal(hasil.ok, false);
    if (hasil.ok) return;
    assert.match(hasil.error.message, /tidak ditemukan/i);
  });
});
