import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import { AuthorizationError } from "@/core/errors/domain-error";
import { ListAntreanTiket } from "@/core/use-cases/layanan/ListAntreanTiket";
import { ListTiketSaya } from "@/core/use-cases/layanan/ListTiketSaya";
import {
  KAB,
  KONTEKS_KAB_TERBUKA,
  PROV,
  KONTEKS_PROV_TERBUKA,
  PEMBACA_KOSONG,
  buatFakeGerbangQuery,
  buatFakePembacaQuery,
  buatFakeTiketStore,
  pembaca,
  tiketFake,
} from "./helpers/layanan-fakes";

function bangun() {
  const fake = buatFakeTiketStore([
    tiketFake({ id: "t-satker", jalur: "SATKER" }),
    tiketFake({ id: "t-lain", pemilikPegawaiId: "lain", jalur: "SATKER" }),
  ]);
  const deps = {
    tiket: fake.store,
    pembaca: buatFakePembacaQuery({
      pemilik: pembaca("pemilik", KAB),
      "ptg-kab": pembaca("ptg-kab", KAB),
      "admin-prov": pembaca("admin-prov", PROV, { adminProvinsi: true }),
      "tanpa-pegawai": PEMBACA_KOSONG,
    }),
    gerbang: buatFakeGerbangQuery({ [KAB]: KONTEKS_KAB_TERBUKA, [PROV]: KONTEKS_PROV_TERBUKA }),
  };
  return { fake, saya: new ListTiketSaya(deps), antrean: new ListAntreanTiket(deps) };
}

describe("ListTiketSaya", () => {
  it("hanya tiket milik sendiri dengan paginasi 20 per halaman", async () => {
    const { saya, fake } = bangun();
    const hasil = await saya.execute({ userId: "pemilik", kelompok: "TERBUKA", page: 3 });
    assert.ok(hasil.ok);
    assert.equal(hasil.value.punyaPegawai, true);
    assert.deepEqual(fake.daftarArgs[0], { mode: "SAYA", kelompok: "TERBUKA", skip: 40, take: 20 });
  });

  it("mengembalikan tiket milik sendiri saja", async () => {
    const { saya } = bangun();
    const hasil = await saya.execute({ userId: "pemilik", kelompok: "TERBUKA", page: 1 });
    assert.ok(hasil.ok);
    assert.deepEqual(hasil.value.rows.map((r) => r.id), ["t-satker"]);
    assert.equal(hasil.value.total, 1);
  });

  it("akun tanpa pegawai: kosong tanpa memanggil store", async () => {
    const { saya, fake } = bangun();
    const hasil = await saya.execute({ userId: "tanpa-pegawai", kelompok: "TERBUKA", page: 1 });
    assert.ok(hasil.ok);
    assert.deepEqual(hasil.value, { rows: [], total: 0, punyaPegawai: false });
    assert.equal(fake.daftarArgs.length, 0);
  });
});

describe("ListAntreanTiket", () => {
  it("pegawai tanpa kapasitas antrean ditolak", async () => {
    const { antrean, fake } = bangun();
    const hasil = await antrean.execute({ userId: "pemilik", kelompok: "TERBUKA", page: 1 });
    assert.ok(!hasil.ok && hasil.error instanceof AuthorizationError);
    assert.equal(fake.daftarArgs.length, 0);
  });

  it("petugas melihat tiket orang lain sebagai PENJAWAB, tanpa tiket sendiri", async () => {
    const { antrean } = bangun();
    const hasil = await antrean.execute({ userId: "ptg-kab", kelompok: "TERBUKA", page: 1 });
    assert.ok(hasil.ok);
    assert.deepEqual(
      hasil.value.rows.map((r) => [r.id, r.peranSaya]),
      [["t-satker", "PENJAWAB"], ["t-lain", "PENJAWAB"]],
    );
  });

  it("ADMIN provinsi membaca tiket SATKER sebagai PEMBACA", async () => {
    const { antrean } = bangun();
    const hasil = await antrean.execute({ userId: "admin-prov", kelompok: "TERBUKA", page: 2 });
    assert.ok(hasil.ok);
    for (const baris of hasil.value.rows) assert.equal(baris.peranSaya, "PEMBACA");
  });
});
