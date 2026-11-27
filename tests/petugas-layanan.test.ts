/**
 * Unit test: penetapan dan pengakhiran petugas layanan. Daftar ini menentukan
 * siapa boleh membaca tiket pegawai lain, jadi tiap jalan pintas yang memberi
 * peran ke pegawai yang salah diuji, dan tiap perubahan harus beraudit.
 */
import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import { TetapkanPetugasLayanan } from "../src/core/use-cases/layanan/TetapkanPetugasLayanan";
import { AkhiriPetugasLayanan } from "../src/core/use-cases/layanan/AkhiriPetugasLayanan";
import { masaBertumpuk } from "../src/core/services/petugas-layanan";
import type {
  IPetugasLayananStore,
  PetugasLayananRow,
} from "../src/core/repositories/IPetugasLayananStore";
import { ConflictError, NotFoundError, ValidationError } from "../src/core/errors/domain-error";

const SATKER = "satker-nnk";
const PEGAWAI = "pegawai-1";
const d = (s: string) => new Date(`${s}T00:00:00Z`);

function baris(over: Partial<PetugasLayananRow> = {}): PetugasLayananRow {
  return {
    id: "pl-1", satkerId: SATKER, satkerNama: "BPS Nunukan", pegawaiId: PEGAWAI,
    pegawaiNama: "Pegawai Satu", tanggalMulai: d("2026-01-01"), tanggalSelesai: null,
    ditetapkanOlehId: "admin-1", ditetapkanOlehNama: "Admin", ditetapkanPada: d("2026-01-01"),
    ...over,
  };
}

function fakeStore(opts: {
  satker?: { id: string } | null;
  pegawai?: { id: string; namaLengkap: string; status: "AKTIF" | "NON_AKTIF"; unitKerjaId: string } | null;
  petugas?: PetugasLayananRow | null;
} = {}) {
  const tulis: Array<{ jenis: string; arg: unknown }> = [];
  const store: IPetugasLayananStore = {
    async list() { return []; },
    async listOpsi() { return { satker: [], pegawai: [] }; },
    async findSatkerAktif() {
      return opts.satker === undefined ? { id: SATKER } : opts.satker;
    },
    async findPegawai() {
      return opts.pegawai === undefined
        ? { id: PEGAWAI, namaLengkap: "Pegawai Satu", status: "AKTIF", unitKerjaId: SATKER }
        : opts.pegawai;
    },
    async findById() {
      return opts.petugas === undefined ? baris() : opts.petugas;
    },
    async tetapkanDenganAudit(input) {
      tulis.push({ jenis: "tetapkan", arg: input });
      return baris({ tanggalMulai: input.tanggalMulai, tanggalSelesai: input.tanggalSelesai });
    },
    async akhiriDenganAudit(id, tanggalSelesai, actorId) {
      tulis.push({ jenis: "akhiri", arg: { id, tanggalSelesai, actorId } });
      return baris({ tanggalSelesai });
    },
  };
  return { store, tulis };
}

const masukan = {
  satkerId: SATKER, pegawaiId: PEGAWAI, tanggalMulai: d("2026-02-01"),
  tanggalSelesai: null, actorId: "admin-1",
};

describe("TetapkanPetugasLayanan", () => {
  it("menetapkan pegawai aktif yang bertugas di satker itu", async () => {
    const { store, tulis } = fakeStore();
    const r = await new TetapkanPetugasLayanan(store).execute(masukan);
    assert.ok(r.ok);
    assert.equal(tulis.length, 1);
    assert.deepEqual(tulis[0]!.arg, masukan);
  });

  it("menolak satker yang tidak ada", async () => {
    const { store, tulis } = fakeStore({ satker: null });
    const r = await new TetapkanPetugasLayanan(store).execute(masukan);
    assert.ok(!r.ok && r.error instanceof NotFoundError);
    assert.equal(tulis.length, 0);
  });

  it("menolak pegawai yang tidak ada", async () => {
    const { store, tulis } = fakeStore({ pegawai: null });
    const r = await new TetapkanPetugasLayanan(store).execute(masukan);
    assert.ok(!r.ok && r.error instanceof NotFoundError);
    assert.equal(tulis.length, 0);
  });

  it("menolak pegawai tidak aktif", async () => {
    const { store, tulis } = fakeStore({
      pegawai: { id: PEGAWAI, namaLengkap: "X", status: "NON_AKTIF", unitKerjaId: SATKER },
    });
    const r = await new TetapkanPetugasLayanan(store).execute(masukan);
    assert.ok(!r.ok && r.error instanceof ValidationError);
    assert.equal(tulis.length, 0);
  });

  it("menolak pegawai yang bertugas di satker lain", async () => {
    const { store, tulis } = fakeStore({
      pegawai: { id: PEGAWAI, namaLengkap: "X", status: "AKTIF", unitKerjaId: "satker-lain" },
    });
    const r = await new TetapkanPetugasLayanan(store).execute(masukan);
    assert.ok(!r.ok && r.error instanceof ConflictError);
    assert.equal(tulis.length, 0);
  });

  it("menolak tanggal selesai yang tidak setelah tanggal mulai", async () => {
    const { store, tulis } = fakeStore();
    const r = await new TetapkanPetugasLayanan(store).execute({
      ...masukan, tanggalSelesai: masukan.tanggalMulai,
    });
    assert.ok(!r.ok && r.error instanceof ValidationError);
    assert.equal(tulis.length, 0);
  });
});

describe("AkhiriPetugasLayanan", () => {
  it("mengakhiri penetapan yang masih terbuka", async () => {
    const { store, tulis } = fakeStore();
    const r = await new AkhiriPetugasLayanan(store).execute({
      id: "pl-1", tanggalSelesai: d("2026-06-01"), actorId: "admin-1",
    });
    assert.ok(r.ok);
    assert.deepEqual(tulis[0]!.arg, { id: "pl-1", tanggalSelesai: d("2026-06-01"), actorId: "admin-1" });
  });

  it("menolak baris yang tidak ada", async () => {
    const { store } = fakeStore({ petugas: null });
    const r = await new AkhiriPetugasLayanan(store).execute({
      id: "x", tanggalSelesai: d("2026-06-01"), actorId: "admin-1",
    });
    assert.ok(!r.ok && r.error instanceof NotFoundError);
  });

  it("menolak baris yang sudah berakhir", async () => {
    const { store, tulis } = fakeStore({ petugas: baris({ tanggalSelesai: d("2026-03-01") }) });
    const r = await new AkhiriPetugasLayanan(store).execute({
      id: "pl-1", tanggalSelesai: d("2026-06-01"), actorId: "admin-1",
    });
    assert.ok(!r.ok && r.error instanceof ConflictError);
    assert.equal(tulis.length, 0);
  });

  it("menolak tanggal selesai yang tidak setelah tanggal mulai", async () => {
    const { store, tulis } = fakeStore();
    const r = await new AkhiriPetugasLayanan(store).execute({
      id: "pl-1", tanggalSelesai: d("2026-01-01"), actorId: "admin-1",
    });
    assert.ok(!r.ok && r.error instanceof ValidationError);
    assert.equal(tulis.length, 0);
  });
});

describe("masaBertumpuk (selesai eksklusif, kosong = tanpa batas)", () => {
  it("bertumpuk bila masa terbuka bertemu masa apa pun setelahnya", () => {
    assert.equal(masaBertumpuk({ mulai: d("2026-01-01"), selesai: null }, { mulai: d("2030-01-01"), selesai: null }), true);
  });
  it("tidak bertumpuk bila masa pertama berakhir tepat saat masa kedua mulai", () => {
    assert.equal(
      masaBertumpuk({ mulai: d("2026-01-01"), selesai: d("2026-02-01") }, { mulai: d("2026-02-01"), selesai: null }),
      false
    );
  });
  it("bertumpuk bila berbagi satu hari", () => {
    assert.equal(
      masaBertumpuk({ mulai: d("2026-01-01"), selesai: d("2026-02-02") }, { mulai: d("2026-02-01"), selesai: null }),
      true
    );
  });
});
