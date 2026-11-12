/**
 * Use case GetDataSaya — bundel data halaman Data Saya. Proyeksi PAK gagal
 * (pegawai tanpa baseline) tidak boleh meruntuhkan halaman: kartu proyeksi
 * jadi null. Query dan proyeksiPak memakai objek biasa (fake).
 */
import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import { GetDataSaya } from "../src/core/use-cases/saya/GetDataSaya";
import type { IDataSayaPageQuery } from "../src/core/repositories/IDataSayaPageQuery";
import type { HitungProyeksiPAK } from "../src/core/use-cases/pak/HitungProyeksiPAK";
import { ValidationError } from "../src/core/errors/domain-error";

const queryFake = (pegawai: unknown) =>
  ({
    findProfilSaya: async () => pegawai,
    findRiwayatJabatanPaged: async () => ({ rows: [{ id: "rj-1" }], total: 1 }),
    listDokumen: async () => [{ id: "dok-1" }],
    findPenetapanPakPaged: async () => ({ rows: [{ id: "pak-1" }], total: 1 }),
    findUsulanTerbaru: async () => ({ statusUsulan: "DRAFT", statusAk: false, golonganAwalId: null, golonganTujuanId: null, statusDokumen: "BELUM_LENGKAP", statusUjiKompetensi: "TIDAK_PERLU", periodeId: null, periodeNamaSnapshot: null, catatanVerifikator: null }),
  }) as unknown as IDataSayaPageQuery;

const proyeksiFake = (hasil: "ok" | "gagal") =>
  ({
    execute: async () =>
      hasil === "ok"
        ? { ok: true, value: { totalAkProyeksi: 120 } }
        : { ok: false, error: new ValidationError("belum ada baseline PAK") },
  }) as unknown as HitungProyeksiPAK;

const input = {
  pegawaiId: "peg-1",
  tahun: 2026,
  riwayatSkip: 0,
  riwayatTake: 10,
  penetapanSkip: 0,
  penetapanTake: 5,
};

describe("GetDataSaya", () => {
  it("ok — seluruh bagian halaman terisi, proyeksi ikut", async () => {
    const hasil = await new GetDataSaya(
      queryFake({ nip: "123", namaLengkap: "Budi" }),
      proyeksiFake("ok"),
    ).execute(input);
    assert.equal(hasil.ok, true);
    if (!hasil.ok) return;
    assert.deepEqual(hasil.value.pegawai, { nip: "123", namaLengkap: "Budi" });
    assert.equal(hasil.value.riwayatJabatan.total, 1);
    assert.equal(hasil.value.penetapan.total, 1);
    assert.deepEqual(hasil.value.dokumen, [{ id: "dok-1" }]);
    assert.deepEqual(hasil.value.proyeksi, { totalAkProyeksi: 120 });
    assert.equal(hasil.value.usulanTerbaru?.statusUsulan, "DRAFT");
  });

  it("ok — proyeksi PAK gagal jadi null, bukan error halaman", async () => {
    const hasil = await new GetDataSaya(
      queryFake(null),
      proyeksiFake("gagal"),
    ).execute(input);
    assert.equal(hasil.ok, true);
    if (!hasil.ok) return;
    assert.equal(hasil.value.pegawai, null);
    assert.equal(hasil.value.proyeksi, null);
  });
});