/**
 * Unit test: keanggotaan tim per satker (Task 6).
 *
 * Invariant:
 * - tambah anggota: satker ∈ cakupan, slot ∈ M2M, pegawai.unitKerjaId === satker
 *   (bukan subtree),
 *   unique aktif (tim, satker, pegawai);
 * - tidak ada pindah-tim (keanggotaan tim lain tidak ditutup);
 * - banyak Ketua diizinkan lintas tim;
 * - ganti jabatan penugasan mewarisi unitKerjaId + sumber;
 * - keluarkan: tglSelesai = tanggalEfektif (bukan −1).
 *
 * Mock IKeanggotaanTimStore menangkap create/tutup/ganti + audit seperti
 * perilaku implementasi (audit entity "keanggotaan_tim", satu transaksi);
 * graf unit dimuat lewat stub loadUnitGraph. Error Prisma (mis. P2002)
 * sudah dipetakan implementasi — mock melempar DomainError final.
 */

import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import { TambahkanAnggotaTim } from "../src/core/use-cases/tim-kerja/TambahkanAnggotaTim";
import { KeluarkanPegawaiDariTim } from "../src/core/use-cases/tim-kerja/KeluarkanPegawaiDariTim";
import { UbahJabatanPenugasanAnggota } from "../src/core/use-cases/tim-kerja/UbahJabatanPenugasanAnggota";
import type { LoadUnitSatkerGraph } from "../src/core/use-cases/tim-kerja/GetTimKerja";
import type { IKeanggotaanTimStore } from "../src/core/repositories/IKeanggotaanTimStore";
import type { IKeanggotaanTimRepository } from "../src/core/repositories/IKeanggotaanTimRepository";
import {
  ConflictError,
  NotFoundError,
  ValidationError,
} from "../src/core/errors/domain-error";
import { StatusPegawai, type JenisSatker } from "../src/generated/prisma/enums";

const TIM_SOSIAL = "tim-sosial";
const TIM_ISO = "tim-iso";
const TIM_IPDS = "tim-ipds";
const TIM_UKK = "tim-ukk";
const UNIT_PROVINSI = "unit-provinsi";
const UNIT_BULUNGAN = "unit-bulungan";
const UNIT_BIDANG = "unit-bidang-bulungan";
const UNIT_TARAKAN = "unit-tarakan";
const PEGAWAI_ID = "pegawai-budi";
const JP_KETUA = "jp-ketua";
const JP_ANGGOTA = "jp-anggota";
const JP_PPK = "jp-ppk";
const TGL = new Date("2026-02-01T00:00:00.000Z");

type Slot = { jabatanPenugasanId: string; kode: string };
type TimRow = {
  id: string;
  jabatanKetuaId: string | null;
  jabatanKetuaNama: string | null;
  berlakuPadaJenisSatker: JenisSatker[];
  slot: Slot[];
};
type UnitRow = {
  id: string;
  parentId: string | null;
  jenisSatker: JenisSatker | null;
};
type BarisRow = {
  id: string;
  timKerjaId: string;
  unitKerjaId: string;
  pegawaiId: string;
  jabatanPenugasanId: string;
  sumber: "MANUAL" | "PENGAJUAN" | "KIPAPP";
  tglMulai: Date;
  tglSelesai: Date | null;
  keterangan: string | null;
  createdAt: Date;
  updatedAt: Date;
};

type Written = {
  updates: Array<{ id: string; data: Record<string, unknown> }>;
  creates: Array<Record<string, unknown>>;
  audits: Array<{ entity: string; entityId: string; action: string }>;
};

function emptyWritten(): Written {
  return { updates: [], creates: [], audits: [] };
}

function defaultTim(overrides: Partial<TimRow> = {}): TimRow {
  return {
    id: TIM_SOSIAL,
    jabatanKetuaId: null,
    jabatanKetuaNama: null,
    berlakuPadaJenisSatker: ["PROVINSI", "KABUPATEN", "KOTA"],
    slot: [
      { jabatanPenugasanId: JP_KETUA, kode: "KETUA" },
      { jabatanPenugasanId: JP_ANGGOTA, kode: "ANGGOTA" },
    ],
    ...overrides,
  };
}

function defaultUnits(): UnitRow[] {
  return [
    { id: UNIT_PROVINSI, parentId: null, jenisSatker: "PROVINSI" },
    { id: UNIT_BULUNGAN, parentId: null, jenisSatker: "KABUPATEN" },
    { id: UNIT_BIDANG, parentId: UNIT_BULUNGAN, jenisSatker: null },
    { id: UNIT_TARAKAN, parentId: null, jenisSatker: "KOTA" },
  ];
}

interface FakeOpts {
  tim?: TimRow | null;
  timById?: Record<string, TimRow | null>;
  pegawai?: {
    id: string;
    unitKerjaId: string;
    status: StatusPegawai;
    namaLengkap: string;
    jabatanId: string | null;
  } | null;
  units?: UnitRow[];
  existingAktif?: {
    id: string;
    timKerjaId: string;
    unitKerjaId: string;
    pegawaiId: string;
  } | null;
  barisById?: BarisRow | null;
  ketuaAktifPada?: boolean;
  transactionError?: unknown;
  written: Written;
}

function fakeDeps(opts: FakeOpts): {
  store: IKeanggotaanTimStore;
  loadUnitGraph: LoadUnitSatkerGraph;
  keanggotaanRepo: IKeanggotaanTimRepository;
} {
  const pegawai = opts.pegawai === undefined
    ? {
        id: PEGAWAI_ID,
        unitKerjaId: UNIT_BULUNGAN,
        status: StatusPegawai.AKTIF,
        namaLengkap: "Budi",
        jabatanId: null,
      }
    : opts.pegawai;
  const units = opts.units ?? defaultUnits();

  const resolveTim = (id: unknown): TimRow | null => {
    if (typeof id === "string" && opts.timById && Object.prototype.hasOwnProperty.call(opts.timById, id)) {
      return opts.timById[id] ?? null;
    }
    if (opts.tim !== undefined) return opts.tim;
    return defaultTim();
  };

  const newId = () => `keanggotaan-new-${opts.written.creates.length + 1}`;
  const audit = (entityId: string, action: string) =>
    opts.written.audits.push({ entity: "keanggotaan_tim", entityId, action });

  const store: IKeanggotaanTimStore = {
    findTimUntukKeanggotaan: async (id) => resolveTim(id),
    findPegawaiRingkas: async () => pegawai,
    findUnitSatker: async (id) => units.find((u) => u.id === id) ?? null,
    findKeanggotaanAktif: async (timKerjaId, unitKerjaId, pegawaiId) => {
      const ex = opts.existingAktif;
      if (
        ex &&
        ex.timKerjaId === timKerjaId &&
        ex.unitKerjaId === unitKerjaId &&
        ex.pegawaiId === pegawaiId
      ) {
        return { id: ex.id };
      }
      return null;
    },
    findBaris: async () => opts.barisById ?? null,
    createDenganAudit: async (data) => {
      if (opts.transactionError) throw opts.transactionError;
      const row = {
        ...data,
        id: newId(),
        tglSelesai: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      opts.written.creates.push({ ...data });
      audit(row.id, "CREATE");
      return row;
    },
    tutupDenganAudit: async (keanggotaanId, data, auditInput) => {
      if (opts.transactionError) throw opts.transactionError;
      opts.written.updates.push({
        id: keanggotaanId,
        data: {
          tglSelesai: data.tglSelesai,
          ...(data.keterangan !== undefined && { keterangan: data.keterangan }),
        },
      });
      audit(keanggotaanId, auditInput.action);
    },
    gantiJabatanDenganAudit: async (barisLamaId, data) => {
      if (opts.transactionError) throw opts.transactionError;
      opts.written.updates.push({
        id: barisLamaId,
        data: { tglSelesai: data.tglTutup },
      });
      audit(barisLamaId, "UPDATE");
      const row = {
        ...data.barisBaru,
        id: newId(),
        tglSelesai: null,
        keterangan: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      opts.written.creates.push({ ...data.barisBaru });
      audit(row.id, "CREATE");
      return row;
    },
  };

  const keanggotaanRepo = {
    findKetuaAktifPada: async () =>
      opts.ketuaAktifPada ? ({} as never) : null,
  } as unknown as IKeanggotaanTimRepository;

  return { store, loadUnitGraph: async () => units, keanggotaanRepo };
}

function inputTambah(
  overrides: Partial<Parameters<TambahkanAnggotaTim["execute"]>[0]> = {},
) {
  return {
    timKerjaId: TIM_SOSIAL,
    pegawaiId: PEGAWAI_ID,
    unitKerjaId: UNIT_BULUNGAN,
    jabatanPenugasanId: JP_KETUA,
    tanggalEfektif: TGL,
    ...overrides,
  };
}

describe("TambahkanAnggotaTim", () => {
  it("UKK menolak keanggotaan ke satker KABUPATEN → ValidationError", async () => {
    const written = emptyWritten();
    const { store, loadUnitGraph, keanggotaanRepo } = fakeDeps({
      tim: defaultTim({
        id: TIM_UKK,
        berlakuPadaJenisSatker: ["PROVINSI"],
      }),
      written,
    });

    const result = await new TambahkanAnggotaTim(store, loadUnitGraph, keanggotaanRepo).execute(
      inputTambah({ timKerjaId: TIM_UKK, unitKerjaId: UNIT_BULUNGAN }),
    );

    assert.equal(result.ok, false);
    assert.ok(!result.ok && result.error instanceof ValidationError);
    assert.equal(result.error.message, "Satker di luar cakupan tim");
    assert.deepEqual(written.creates, []);
  });

  it("slot bukan milik tim → ValidationError", async () => {
    const written = emptyWritten();
    const { store, loadUnitGraph, keanggotaanRepo } = fakeDeps({
      tim: defaultTim({ slot: [{ jabatanPenugasanId: JP_KETUA, kode: "KETUA" }] }),
      written,
    });

    const result = await new TambahkanAnggotaTim(store, loadUnitGraph, keanggotaanRepo).execute(
      inputTambah({ jabatanPenugasanId: JP_PPK }),
    );

    assert.equal(result.ok, false);
    assert.ok(!result.ok && result.error instanceof ValidationError);
    assert.equal(result.error.message, "Jabatan penugasan bukan slot tim ini");
    assert.deepEqual(written.creates, []);
  });

  it("pegawai di satker lain → ValidationError", async () => {
    const written = emptyWritten();
    const { store, loadUnitGraph, keanggotaanRepo } = fakeDeps({
      pegawai: {
        id: PEGAWAI_ID,
        unitKerjaId: UNIT_TARAKAN,
        status: StatusPegawai.AKTIF,
        namaLengkap: "Budi",
        jabatanId: null,
      },
      written,
    });

    const result = await new TambahkanAnggotaTim(store, loadUnitGraph, keanggotaanRepo).execute(
      inputTambah({ unitKerjaId: UNIT_BULUNGAN }),
    );

    assert.equal(result.ok, false);
    assert.ok(!result.ok && result.error instanceof ValidationError);
    assert.equal(result.error.message, "Pegawai tidak berada di satker yang dipilih");
    assert.deepEqual(written.creates, []);
  });

  it("menolak pegawai BPS Nunukan untuk tim di BPS Provinsi (Pasal 8 tidak menjadikan Kab/Kota isi BPS Provinsi)", async () => {
    const written = emptyWritten();
    const units: UnitRow[] = [
      { id: "prov", parentId: null, jenisSatker: "PROVINSI" },
      { id: "nnk", parentId: "prov", jenisSatker: "KABUPATEN" },
    ];
    const { store, loadUnitGraph, keanggotaanRepo } = fakeDeps({
      units,
      pegawai: {
        id: PEGAWAI_ID,
        unitKerjaId: "nnk",
        status: StatusPegawai.AKTIF,
        namaLengkap: "Budi",
        jabatanId: null,
      },
      written,
    });

    const result = await new TambahkanAnggotaTim(store, loadUnitGraph, keanggotaanRepo).execute(
      inputTambah({ unitKerjaId: "prov" }),
    );

    assert.equal(result.ok, false);
    assert.ok(!result.ok && result.error instanceof ValidationError);
    if (!result.ok) assert.match(result.error.message, /tidak berada di satker/);
    assert.deepEqual(written.creates, []);
  });

  it("satu pegawai Ketua di ISO dan Ketua di IPDS sekaligus → sukses", async () => {
    const written = emptyWritten();
    const { store, loadUnitGraph, keanggotaanRepo } = fakeDeps({
      pegawai: {
        id: PEGAWAI_ID,
        unitKerjaId: UNIT_PROVINSI,
        status: StatusPegawai.AKTIF,
        namaLengkap: "Budi",
        jabatanId: null,
      },
      timById: {
        [TIM_ISO]: defaultTim({
          id: TIM_ISO,
          berlakuPadaJenisSatker: ["PROVINSI"],
          slot: [{ jabatanPenugasanId: JP_KETUA, kode: "KETUA" }],
        }),
        [TIM_IPDS]: defaultTim({
          id: TIM_IPDS,
          berlakuPadaJenisSatker: ["PROVINSI"],
          slot: [{ jabatanPenugasanId: JP_KETUA, kode: "KETUA" }],
        }),
      },
      written,
    });
    const uc = new TambahkanAnggotaTim(store, loadUnitGraph, keanggotaanRepo);

    const iso = await uc.execute(
      inputTambah({
        timKerjaId: TIM_ISO,
        unitKerjaId: UNIT_PROVINSI,
        jabatanPenugasanId: JP_KETUA,
      }),
    );
    const ipds = await uc.execute(
      inputTambah({
        timKerjaId: TIM_IPDS,
        unitKerjaId: UNIT_PROVINSI,
        jabatanPenugasanId: JP_KETUA,
      }),
    );

    assert.equal(iso.ok, true);
    assert.equal(ipds.ok, true);
    assert.equal(written.creates.length, 2);
    assert.equal(written.creates[0].timKerjaId, TIM_ISO);
    assert.equal(written.creates[1].timKerjaId, TIM_IPDS);
    assert.equal(written.creates[0].jabatanPenugasanId, JP_KETUA);
    assert.equal(written.creates[1].jabatanPenugasanId, JP_KETUA);
    assert.deepEqual(written.updates, []);
  });

  it("dua baris aktif Tim Sosial satker yang sama → ConflictError", async () => {
    const written = emptyWritten();
    const { store, loadUnitGraph, keanggotaanRepo } = fakeDeps({
      existingAktif: {
        id: "k-existing",
        timKerjaId: TIM_SOSIAL,
        unitKerjaId: UNIT_BULUNGAN,
        pegawaiId: PEGAWAI_ID,
      },
      written,
    });

    const result = await new TambahkanAnggotaTim(
      store,
      loadUnitGraph,
      keanggotaanRepo,
    ).execute(inputTambah());

    assert.equal(result.ok, false);
    assert.ok(!result.ok && result.error instanceof ConflictError);
    assert.deepEqual(written.creates, []);
  });

  it("tidak menutup keanggotaan tim lain (tidak ada pindah-tim)", async () => {
    const written = emptyWritten();
    const { store, loadUnitGraph, keanggotaanRepo } = fakeDeps({
      pegawai: {
        id: PEGAWAI_ID,
        unitKerjaId: UNIT_PROVINSI,
        status: StatusPegawai.AKTIF,
        namaLengkap: "Budi",
        jabatanId: null,
      },
      tim: defaultTim({
        id: TIM_ISO,
        berlakuPadaJenisSatker: ["PROVINSI"],
        slot: [{ jabatanPenugasanId: JP_KETUA, kode: "KETUA" }],
      }),
      existingAktif: {
        id: "k-ipds-aktif",
        timKerjaId: TIM_IPDS,
        unitKerjaId: UNIT_PROVINSI,
        pegawaiId: PEGAWAI_ID,
      },
      written,
    });

    const result = await new TambahkanAnggotaTim(store, loadUnitGraph, keanggotaanRepo).execute(
      inputTambah({
        timKerjaId: TIM_ISO,
        unitKerjaId: UNIT_PROVINSI,
        jabatanPenugasanId: JP_KETUA,
      }),
    );

    assert.equal(result.ok, true);
    assert.equal(written.creates.length, 1);
    assert.equal(written.creates[0].timKerjaId, TIM_ISO);
    assert.deepEqual(written.updates, []);
    assert.equal(written.audits.filter((a) => a.action === "UPDATE").length, 0);
  });

  it("conflict dari store (P2002 sudah dipetakan implementasi) → ConflictError", async () => {
    const written = emptyWritten();
    const { store, loadUnitGraph, keanggotaanRepo } = fakeDeps({
      transactionError: new ConflictError("Unique constraint failed"),
      written,
    });

    const result = await new TambahkanAnggotaTim(
      store,
      loadUnitGraph,
      keanggotaanRepo,
    ).execute(inputTambah());

    assert.equal(result.ok, false);
    assert.ok(!result.ok && result.error instanceof ConflictError);
  });

  it("unitKerjaId bukan satker → ValidationError", async () => {
    const written = emptyWritten();
    const { store, loadUnitGraph, keanggotaanRepo } = fakeDeps({
      pegawai: {
        id: PEGAWAI_ID,
        unitKerjaId: UNIT_BIDANG,
        status: StatusPegawai.AKTIF,
        namaLengkap: "Budi",
        jabatanId: null,
      },
      written,
    });

    const result = await new TambahkanAnggotaTim(store, loadUnitGraph, keanggotaanRepo).execute(
      inputTambah({ unitKerjaId: UNIT_BIDANG }),
    );

    assert.equal(result.ok, false);
    assert.ok(!result.ok && result.error instanceof ValidationError);
    assert.equal(result.error.message, "unitKerjaId harus satker");
    assert.deepEqual(written.creates, []);
  });

  it("pegawai terdaftar di Bagian/Subbagian (bukan langsung di satker) → ValidationError", async () => {
    // pegawai.unitKerjaId selalu satker,
    // jadi keanggotaan tidak lagi naik lewat hierarki subtree.
    const written = emptyWritten();
    const { store, loadUnitGraph, keanggotaanRepo } = fakeDeps({
      pegawai: {
        id: PEGAWAI_ID,
        unitKerjaId: UNIT_BIDANG,
        status: StatusPegawai.AKTIF,
        namaLengkap: "Budi",
        jabatanId: null,
      },
      written,
    });

    const result = await new TambahkanAnggotaTim(
      store,
      loadUnitGraph,
      keanggotaanRepo,
    ).execute(inputTambah());

    assert.equal(result.ok, false);
    assert.ok(!result.ok && result.error instanceof ValidationError);
    assert.equal(result.error.message, "Pegawai tidak berada di satker yang dipilih");
    assert.deepEqual(written.creates, []);
  });

  it("pegawai NON_AKTIF → ValidationError; soft-deleted → NotFoundError", async () => {
    const writtenNon = emptyWritten();
    const depsNon = fakeDeps({
      pegawai: {
        id: PEGAWAI_ID,
        unitKerjaId: UNIT_BULUNGAN,
        status: StatusPegawai.NON_AKTIF,
        namaLengkap: "Budi",
        jabatanId: null,
      },
      written: writtenNon,
    });
    const r1 = await new TambahkanAnggotaTim(
      depsNon.store,
      depsNon.loadUnitGraph,
      depsNon.keanggotaanRepo,
    ).execute(
      inputTambah(),
    );
    assert.ok(!r1.ok && r1.error instanceof ValidationError);
    assert.equal(r1.error.message, "Hanya pegawai aktif yang dapat ditambahkan ke tim");
    assert.deepEqual(writtenNon.creates, []);

    const writtenDel = emptyWritten();
    const depsDel = fakeDeps({ pegawai: null, written: writtenDel });
    const r2 = await new TambahkanAnggotaTim(
      depsDel.store,
      depsDel.loadUnitGraph,
      depsDel.keanggotaanRepo,
    ).execute(
      inputTambah(),
    );
    assert.ok(!r2.ok && r2.error instanceof NotFoundError);
  });

  it("tim tidak ditemukan → NotFoundError", async () => {
    const written = emptyWritten();
    const { store, loadUnitGraph, keanggotaanRepo } = fakeDeps({ tim: null, written });
    const result = await new TambahkanAnggotaTim(store, loadUnitGraph, keanggotaanRepo).execute(
      inputTambah(),
    );
    assert.ok(!result.ok && result.error instanceof NotFoundError);
    assert.deepEqual(written.creates, []);
  });

  it("audit log CREATE tercatat di transaksi yang sama; tanpa UPDATE tim lain", async () => {
    const written = emptyWritten();
    const { store, loadUnitGraph, keanggotaanRepo } = fakeDeps({ written });
    await new TambahkanAnggotaTim(store, loadUnitGraph, keanggotaanRepo).execute(
      inputTambah({ actorId: "user-admin" }),
    );

    assert.equal(written.audits.length, 1);
    assert.equal(written.audits[0].action, "CREATE");
    assert.equal(written.audits[0].entity, "keanggotaan_tim");
    assert.deepEqual(written.updates, []);
  });
});

describe("UbahJabatanPenugasanAnggota", () => {
  const TGL_MULAI = new Date("2026-01-01T00:00:00.000Z");
  const barisAktif = (overrides: Partial<BarisRow> = {}): BarisRow => ({
    id: "k-1",
    timKerjaId: TIM_SOSIAL,
    unitKerjaId: UNIT_BULUNGAN,
    pegawaiId: PEGAWAI_ID,
    jabatanPenugasanId: JP_KETUA,
    sumber: "KIPAPP",
    tglMulai: TGL_MULAI,
    tglSelesai: null,
    keterangan: null,
    createdAt: TGL_MULAI,
    updatedAt: TGL_MULAI,
    ...overrides,
  });

  it("UbahJabatanPenugasanAnggota mewarisi unitKerjaId dan sumber", async () => {
    const written = emptyWritten();
    const { store, keanggotaanRepo } = fakeDeps({ barisById: barisAktif(), written });

    const result = await new UbahJabatanPenugasanAnggota(store, keanggotaanRepo).execute({
      keanggotaanId: "k-1",
      jabatanPenugasanId: JP_ANGGOTA,
      tanggalEfektif: TGL,
      actorId: "u",
    });

    assert.equal(result.ok, true);
    assert.equal(written.updates.length, 1);
    assert.equal(
      (written.updates[0].data.tglSelesai as Date).toISOString(),
      new Date("2026-01-31T00:00:00.000Z").toISOString(),
    );
    assert.equal(written.creates.length, 1);
    assert.equal(written.creates[0].unitKerjaId, UNIT_BULUNGAN);
    assert.equal(written.creates[0].sumber, "KIPAPP");
    assert.equal(written.creates[0].jabatanPenugasanId, JP_ANGGOTA);
    assert.equal(written.creates[0].timKerjaId, TIM_SOSIAL);
    assert.equal(written.creates[0].pegawaiId, PEGAWAI_ID);
    assert.equal((written.creates[0].tglMulai as Date).toISOString(), TGL.toISOString());
    assert.equal(written.audits.filter((a) => a.action === "UPDATE").length, 1);
    assert.equal(written.audits.filter((a) => a.action === "CREATE").length, 1);
  });

  it("UbahJabatanPenugasanAnggota slot di luar M2M → ValidationError", async () => {
    const written = emptyWritten();
    const { store, keanggotaanRepo } = fakeDeps({
      barisById: barisAktif(),
      tim: defaultTim({
        slot: [{ jabatanPenugasanId: JP_KETUA, kode: "KETUA" }],
      }),
      written,
    });

    const result = await new UbahJabatanPenugasanAnggota(store, keanggotaanRepo).execute({
      keanggotaanId: "k-1",
      jabatanPenugasanId: JP_PPK,
      tanggalEfektif: TGL,
    });

    assert.ok(!result.ok && result.error instanceof ValidationError);
    assert.equal(result.error.message, "Jabatan penugasan bukan slot tim ini");
    assert.deepEqual(written.creates, []);
    assert.deepEqual(written.updates, []);
  });

  it("baris hilang / timKerjaId mismatch → NotFoundError", async () => {
    const writtenMissing = emptyWritten();
    const depsMissing = fakeDeps({ barisById: null, written: writtenMissing });
    const r1 = await new UbahJabatanPenugasanAnggota(
      depsMissing.store,
      depsMissing.keanggotaanRepo,
    ).execute({
      keanggotaanId: "k-hilang",
      jabatanPenugasanId: JP_ANGGOTA,
      tanggalEfektif: TGL,
    });
    assert.ok(!r1.ok && r1.error instanceof NotFoundError);

    const writtenMismatch = emptyWritten();
    const depsMismatch = fakeDeps({
      barisById: barisAktif({ timKerjaId: "tim-lain" }),
      written: writtenMismatch,
    });
    const r2 = await new UbahJabatanPenugasanAnggota(
      depsMismatch.store,
      depsMismatch.keanggotaanRepo,
    ).execute({
      keanggotaanId: "k-1",
      timKerjaId: TIM_SOSIAL,
      jabatanPenugasanId: JP_ANGGOTA,
      tanggalEfektif: TGL,
    });
    assert.ok(!r2.ok && r2.error instanceof NotFoundError);
    assert.deepEqual(writtenMismatch.creates, []);
  });

  it("sudah tertutup → ConflictError; tanggalEfektif <= tglMulai → ValidationError", async () => {
    const writtenClosed = emptyWritten();
    const depsClosed = fakeDeps({
      barisById: barisAktif({ tglSelesai: new Date("2026-03-01") }),
      written: writtenClosed,
    });
    const r1 = await new UbahJabatanPenugasanAnggota(
      depsClosed.store,
      depsClosed.keanggotaanRepo,
    ).execute({
      keanggotaanId: "k-1",
      jabatanPenugasanId: JP_ANGGOTA,
      tanggalEfektif: TGL,
    });
    assert.ok(!r1.ok && r1.error instanceof ConflictError);

    const writtenTgl = emptyWritten();
    const depsTgl = fakeDeps({
      barisById: barisAktif({ tglMulai: TGL }),
      written: writtenTgl,
    });
    const r2 = await new UbahJabatanPenugasanAnggota(
      depsTgl.store,
      depsTgl.keanggotaanRepo,
    ).execute({
      keanggotaanId: "k-1",
      jabatanPenugasanId: JP_ANGGOTA,
      tanggalEfektif: TGL,
    });
    assert.ok(!r2.ok && r2.error instanceof ValidationError);
    assert.deepEqual(writtenTgl.creates, []);
  });

  it("menolak promosi KETUA organik bila jabatan resmi tidak sesuai", async () => {
    const written = emptyWritten();
    const deps = fakeDeps({
      barisById: barisAktif({ jabatanPenugasanId: JP_ANGGOTA }),
      tim: defaultTim({
        jabatanKetuaId: "jabatan-kepala",
        jabatanKetuaNama: "Kepala Bagian Umum",
      }),
      pegawai: {
        id: PEGAWAI_ID,
        unitKerjaId: UNIT_BULUNGAN,
        status: StatusPegawai.AKTIF,
        namaLengkap: "Budi",
        jabatanId: "jabatan-lain",
      },
      written,
    });

    const result = await new UbahJabatanPenugasanAnggota(
      deps.store,
      deps.keanggotaanRepo,
    ).execute({
      keanggotaanId: "k-1",
      jabatanPenugasanId: JP_KETUA,
      tanggalEfektif: TGL,
    });

    assert.ok(!result.ok && result.error instanceof ConflictError);
    assert.match(result.error.message, /Kepala Bagian Umum/);
    assert.deepEqual(written.creates, []);
    assert.deepEqual(written.updates, []);
  });

  it("menolak promosi KETUA organik bila ketua lain berlaku pada tanggal efektif", async () => {
    const written = emptyWritten();
    const deps = fakeDeps({
      barisById: barisAktif({ jabatanPenugasanId: JP_ANGGOTA }),
      tim: defaultTim({
        jabatanKetuaId: "jabatan-kepala",
        jabatanKetuaNama: "Kepala Bagian Umum",
      }),
      pegawai: {
        id: PEGAWAI_ID,
        unitKerjaId: UNIT_BULUNGAN,
        status: StatusPegawai.AKTIF,
        namaLengkap: "Budi",
        jabatanId: "jabatan-kepala",
      },
      ketuaAktifPada: true,
      written,
    });

    const result = await new UbahJabatanPenugasanAnggota(
      deps.store,
      deps.keanggotaanRepo,
    ).execute({
      keanggotaanId: "k-1",
      jabatanPenugasanId: JP_KETUA,
      tanggalEfektif: TGL,
    });

    assert.ok(!result.ok && result.error instanceof ConflictError);
    assert.deepEqual(written.creates, []);
    assert.deepEqual(written.updates, []);
  });
});

describe("KeluarkanPegawaiDariTim", () => {
  const TGL_MULAI = new Date("2026-01-01T00:00:00.000Z");
  const barisAktif = (overrides: Partial<BarisRow> = {}): BarisRow => ({
    id: "k-1",
    timKerjaId: TIM_SOSIAL,
    unitKerjaId: UNIT_BULUNGAN,
    pegawaiId: PEGAWAI_ID,
    jabatanPenugasanId: JP_KETUA,
    sumber: "MANUAL",
    tglMulai: TGL_MULAI,
    tglSelesai: null,
    keterangan: null,
    createdAt: TGL_MULAI,
    updatedAt: TGL_MULAI,
    ...overrides,
  });

  it("Keluarkan: tglSelesai = tanggalEfektif", async () => {
    const written = emptyWritten();
    const { store } = fakeDeps({ barisById: barisAktif(), written });

    const result = await new KeluarkanPegawaiDariTim(store).execute({
      keanggotaanId: "k-1",
      tanggalEfektif: TGL,
      keterangan: "pindah satker",
      actorId: "u",
    });

    assert.equal(result.ok, true);
    assert.equal(written.updates.length, 1);
    assert.equal((written.updates[0].data.tglSelesai as Date).toISOString(), TGL.toISOString());
    assert.equal(written.creates.length, 0);
  });

  it("baris sudah tertutup → ConflictError", async () => {
    const written = emptyWritten();
    const { store } = fakeDeps({
      barisById: barisAktif({ tglSelesai: new Date("2026-03-01") }),
      written,
    });
    const result = await new KeluarkanPegawaiDariTim(store).execute({
      keanggotaanId: "k-1",
      tanggalEfektif: TGL,
    });

    assert.ok(!result.ok && result.error instanceof ConflictError);
    assert.deepEqual(written.updates, []);
  });

  it("tanggalEfektif < tglMulai → ValidationError", async () => {
    const written = emptyWritten();
    const { store } = fakeDeps({
      barisById: barisAktif({ tglMulai: new Date("2026-03-01T00:00:00.000Z") }),
      written,
    });
    const result = await new KeluarkanPegawaiDariTim(store).execute({
      keanggotaanId: "k-1",
      tanggalEfektif: TGL,
    });

    assert.ok(!result.ok && result.error instanceof ValidationError);
    assert.deepEqual(written.updates, []);
  });

  it("timKerjaId mismatch → NotFoundError; path cocok → sukses", async () => {
    const writtenMismatch = emptyWritten();
    const depsMismatch = fakeDeps({
      barisById: barisAktif({ timKerjaId: "tim-lain" }),
      written: writtenMismatch,
    });
    const r1 = await new KeluarkanPegawaiDariTim(depsMismatch.store).execute({
      keanggotaanId: "k-1",
      timKerjaId: TIM_SOSIAL,
      tanggalEfektif: TGL,
    });
    assert.ok(!r1.ok && r1.error instanceof NotFoundError);
    assert.deepEqual(writtenMismatch.updates, []);

    const writtenOk = emptyWritten();
    const depsOk = fakeDeps({ barisById: barisAktif(), written: writtenOk });
    const r2 = await new KeluarkanPegawaiDariTim(depsOk.store).execute({
      keanggotaanId: "k-1",
      timKerjaId: TIM_SOSIAL,
      tanggalEfektif: TGL,
    });
    assert.equal(r2.ok, true);
    assert.equal(writtenOk.updates.length, 1);
  });
});
