/**
 * Unit test: keanggotaan tim per satker (Task 6).
 *
 * Invariant:
 * - tambah anggota: satker ∈ cakupan, slot ∈ M2M, pegawai di subtree satker,
 *   unique aktif (tim, satker, pegawai);
 * - tidak ada pindah-tim (keanggotaan tim lain tidak ditutup);
 * - banyak Ketua diizinkan lintas tim;
 * - ganti jabatan penugasan mewarisi unitKerjaId + sumber;
 * - keluarkan: tglSelesai = tanggalEfektif (bukan −1).
 *
 * Fake prisma menangkap create/update/auditLog.create lewat stub $transaction.
 */

import assert from "node:assert/strict";
import { describe, it } from "vitest";
import { TambahkanAnggotaTim } from "../src/core/use-cases/tim-kerja/TambahkanAnggotaTim";
import { KeluarkanPegawaiDariTim } from "../src/core/use-cases/tim-kerja/KeluarkanPegawaiDariTim";
import { UbahJabatanPenugasanAnggota } from "../src/core/use-cases/tim-kerja/UbahJabatanPenugasanAnggota";
import {
  ConflictError,
  NotFoundError,
  ValidationError,
} from "../src/core/errors/domain-error";
import {
  Prisma,
  StatusPegawai,
  type JenisSatker,
  type PrismaClient,
} from "../src/generated/prisma/client";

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

type Slot = { jabatanPenugasanId: string };
type TimRow = {
  id: string;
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
    berlakuPadaJenisSatker: ["PROVINSI", "KABUPATEN", "KOTA"],
    slot: [{ jabatanPenugasanId: JP_KETUA }, { jabatanPenugasanId: JP_ANGGOTA }],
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
  } | null;
  units?: UnitRow[];
  existingAktif?: {
    id: string;
    timKerjaId: string;
    unitKerjaId: string;
    pegawaiId: string;
  } | null;
  barisById?: BarisRow | null;
  transactionError?: unknown;
  written: Written;
}

function p2002UniqueTimSatkerPegawai() {
  return new Prisma.PrismaClientKnownRequestError("Unique constraint failed", {
    code: "P2002",
    clientVersion: "7.0.0",
    meta: { target: ["tim_kerja_id", "unit_kerja_id", "pegawai_id"] },
  });
}

function fakePrisma(opts: FakeOpts): PrismaClient {
  const pegawai = opts.pegawai === undefined
    ? { id: PEGAWAI_ID, unitKerjaId: UNIT_BULUNGAN, status: StatusPegawai.AKTIF, namaLengkap: "Budi" }
    : opts.pegawai;
  const units = opts.units ?? defaultUnits();

  const resolveTim = (id: unknown): TimRow | null => {
    if (typeof id === "string" && opts.timById && Object.prototype.hasOwnProperty.call(opts.timById, id)) {
      return opts.timById[id] ?? null;
    }
    if (opts.tim !== undefined) return opts.tim;
    return defaultTim();
  };

  const findFirstKeanggotaan = (where: Record<string, unknown>) => {
    if (where.id !== undefined) return opts.barisById ?? null;
    if (
      where.tglSelesai === null &&
      typeof where.timKerjaId === "string" &&
      typeof where.unitKerjaId === "string" &&
      typeof where.pegawaiId === "string"
    ) {
      const ex = opts.existingAktif;
      if (
        ex &&
        ex.timKerjaId === where.timKerjaId &&
        ex.unitKerjaId === where.unitKerjaId &&
        ex.pegawaiId === where.pegawaiId
      ) {
        return ex;
      }
    }
    return null;
  };

  return {
    timKerja: {
      findFirst: async (args: { where: Record<string, unknown> }) => resolveTim(args.where.id),
    },
    pegawai: { findFirst: async () => pegawai },
    unitKerja: {
      findFirst: async (args: { where: Record<string, unknown> }) => {
        const id = args.where.id;
        return units.find((u) => u.id === id) ?? null;
      },
      findMany: async () => units,
    },
    keanggotaanTim: {
      findFirst: async (args: { where: Record<string, unknown> }) => findFirstKeanggotaan(args.where),
    },
    $transaction: async (cb: (tx: unknown) => Promise<unknown>) => {
      if (opts.transactionError) throw opts.transactionError;
      return cb({
        keanggotaanTim: {
          update: async (args: { where: { id: string }; data: Record<string, unknown> }) => {
            opts.written.updates.push({ id: args.where.id, data: args.data });
            return { id: args.where.id, ...args.data };
          },
          create: async (args: { data: Record<string, unknown> }) => {
            const row = {
              id: `keanggotaan-new-${opts.written.creates.length + 1}`,
              createdAt: new Date(),
              updatedAt: new Date(),
              tglSelesai: null,
              keterangan: null,
              sumber: "MANUAL",
              ...args.data,
            };
            opts.written.creates.push(args.data);
            return row;
          },
        },
        auditLog: {
          create: async (args: { data: { entity: string; entityId: string; action: string } }) => {
            opts.written.audits.push(args.data);
            return args.data;
          },
        },
      });
    },
  } as unknown as PrismaClient;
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
    const prisma = fakePrisma({
      tim: defaultTim({
        id: TIM_UKK,
        berlakuPadaJenisSatker: ["PROVINSI"],
      }),
      written,
    });

    const result = await new TambahkanAnggotaTim(prisma).execute(
      inputTambah({ timKerjaId: TIM_UKK, unitKerjaId: UNIT_BULUNGAN }),
    );

    assert.equal(result.ok, false);
    assert.ok(!result.ok && result.error instanceof ValidationError);
    assert.equal(result.error.message, "Satker di luar cakupan tim");
    assert.deepEqual(written.creates, []);
  });

  it("slot bukan milik tim → ValidationError", async () => {
    const written = emptyWritten();
    const prisma = fakePrisma({
      tim: defaultTim({ slot: [{ jabatanPenugasanId: JP_KETUA }] }),
      written,
    });

    const result = await new TambahkanAnggotaTim(prisma).execute(
      inputTambah({ jabatanPenugasanId: JP_PPK }),
    );

    assert.equal(result.ok, false);
    assert.ok(!result.ok && result.error instanceof ValidationError);
    assert.equal(result.error.message, "Jabatan penugasan bukan slot tim ini");
    assert.deepEqual(written.creates, []);
  });

  it("pegawai di luar subtree satker → ValidationError", async () => {
    const written = emptyWritten();
    const prisma = fakePrisma({
      pegawai: {
        id: PEGAWAI_ID,
        unitKerjaId: UNIT_TARAKAN,
        status: StatusPegawai.AKTIF,
        namaLengkap: "Budi",
      },
      written,
    });

    const result = await new TambahkanAnggotaTim(prisma).execute(
      inputTambah({ unitKerjaId: UNIT_BULUNGAN }),
    );

    assert.equal(result.ok, false);
    assert.ok(!result.ok && result.error instanceof ValidationError);
    assert.equal(result.error.message, "Pegawai tidak berada di subtree satker yang dipilih");
    assert.deepEqual(written.creates, []);
  });

  it("satu pegawai Ketua di ISO dan Ketua di IPDS sekaligus → sukses", async () => {
    const written = emptyWritten();
    const prisma = fakePrisma({
      pegawai: {
        id: PEGAWAI_ID,
        unitKerjaId: UNIT_PROVINSI,
        status: StatusPegawai.AKTIF,
        namaLengkap: "Budi",
      },
      timById: {
        [TIM_ISO]: defaultTim({
          id: TIM_ISO,
          berlakuPadaJenisSatker: ["PROVINSI"],
          slot: [{ jabatanPenugasanId: JP_KETUA }],
        }),
        [TIM_IPDS]: defaultTim({
          id: TIM_IPDS,
          berlakuPadaJenisSatker: ["PROVINSI"],
          slot: [{ jabatanPenugasanId: JP_KETUA }],
        }),
      },
      written,
    });
    const uc = new TambahkanAnggotaTim(prisma);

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
    const prisma = fakePrisma({
      existingAktif: {
        id: "k-existing",
        timKerjaId: TIM_SOSIAL,
        unitKerjaId: UNIT_BULUNGAN,
        pegawaiId: PEGAWAI_ID,
      },
      written,
    });

    const result = await new TambahkanAnggotaTim(prisma).execute(inputTambah());

    assert.equal(result.ok, false);
    assert.ok(!result.ok && result.error instanceof ConflictError);
    assert.deepEqual(written.creates, []);
  });

  it("tidak menutup keanggotaan tim lain (tidak ada pindah-tim)", async () => {
    const written = emptyWritten();
    const prisma = fakePrisma({
      pegawai: {
        id: PEGAWAI_ID,
        unitKerjaId: UNIT_PROVINSI,
        status: StatusPegawai.AKTIF,
        namaLengkap: "Budi",
      },
      tim: defaultTim({
        id: TIM_ISO,
        berlakuPadaJenisSatker: ["PROVINSI"],
        slot: [{ jabatanPenugasanId: JP_KETUA }],
      }),
      existingAktif: {
        id: "k-ipds-aktif",
        timKerjaId: TIM_IPDS,
        unitKerjaId: UNIT_PROVINSI,
        pegawaiId: PEGAWAI_ID,
      },
      written,
    });

    const result = await new TambahkanAnggotaTim(prisma).execute(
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

  it("P2002 unique (tim,satker,pegawai) → ConflictError", async () => {
    const written = emptyWritten();
    const prisma = fakePrisma({
      transactionError: p2002UniqueTimSatkerPegawai(),
      written,
    });

    const result = await new TambahkanAnggotaTim(prisma).execute(inputTambah());

    assert.equal(result.ok, false);
    assert.ok(!result.ok && result.error instanceof ConflictError);
  });

  it("unitKerjaId bukan satker → ValidationError", async () => {
    const written = emptyWritten();
    const prisma = fakePrisma({
      pegawai: {
        id: PEGAWAI_ID,
        unitKerjaId: UNIT_BIDANG,
        status: StatusPegawai.AKTIF,
        namaLengkap: "Budi",
      },
      written,
    });

    const result = await new TambahkanAnggotaTim(prisma).execute(
      inputTambah({ unitKerjaId: UNIT_BIDANG }),
    );

    assert.equal(result.ok, false);
    assert.ok(!result.ok && result.error instanceof ValidationError);
    assert.equal(result.error.message, "unitKerjaId harus satker");
    assert.deepEqual(written.creates, []);
  });

  it("pegawai di child unit satker → sukses", async () => {
    const written = emptyWritten();
    const prisma = fakePrisma({
      pegawai: {
        id: PEGAWAI_ID,
        unitKerjaId: UNIT_BIDANG,
        status: StatusPegawai.AKTIF,
        namaLengkap: "Budi",
      },
      written,
    });

    const result = await new TambahkanAnggotaTim(prisma).execute(inputTambah());

    assert.equal(result.ok, true);
    assert.equal(written.creates.length, 1);
    assert.equal(written.creates[0].unitKerjaId, UNIT_BULUNGAN);
    assert.equal(written.creates[0].jabatanPenugasanId, JP_KETUA);
    assert.deepEqual(written.updates, []);
  });

  it("pegawai NON_AKTIF → ValidationError; soft-deleted → NotFoundError", async () => {
    const writtenNon = emptyWritten();
    const r1 = await new TambahkanAnggotaTim(
      fakePrisma({
        pegawai: {
          id: PEGAWAI_ID,
          unitKerjaId: UNIT_BULUNGAN,
          status: StatusPegawai.NON_AKTIF,
          namaLengkap: "Budi",
        },
        written: writtenNon,
      }),
    ).execute(inputTambah());
    assert.ok(!r1.ok && r1.error instanceof ValidationError);
    assert.equal(r1.error.message, "Hanya pegawai aktif yang dapat ditambahkan ke tim");
    assert.deepEqual(writtenNon.creates, []);

    const writtenDel = emptyWritten();
    const r2 = await new TambahkanAnggotaTim(
      fakePrisma({ pegawai: null, written: writtenDel }),
    ).execute(inputTambah());
    assert.ok(!r2.ok && r2.error instanceof NotFoundError);
  });

  it("tim tidak ditemukan → NotFoundError", async () => {
    const written = emptyWritten();
    const result = await new TambahkanAnggotaTim(
      fakePrisma({ tim: null, written }),
    ).execute(inputTambah());
    assert.ok(!result.ok && result.error instanceof NotFoundError);
    assert.deepEqual(written.creates, []);
  });

  it("audit log CREATE tercatat di transaksi yang sama; tanpa UPDATE tim lain", async () => {
    const written = emptyWritten();
    await new TambahkanAnggotaTim(fakePrisma({ written })).execute(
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
    ...overrides,
  });

  it("UbahJabatanPenugasanAnggota mewarisi unitKerjaId dan sumber", async () => {
    const written = emptyWritten();
    const prisma = fakePrisma({ barisById: barisAktif(), written });

    const result = await new UbahJabatanPenugasanAnggota(prisma).execute({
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
    const prisma = fakePrisma({
      barisById: barisAktif(),
      tim: defaultTim({ slot: [{ jabatanPenugasanId: JP_KETUA }] }),
      written,
    });

    const result = await new UbahJabatanPenugasanAnggota(prisma).execute({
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
    const r1 = await new UbahJabatanPenugasanAnggota(
      fakePrisma({ barisById: null, written: writtenMissing }),
    ).execute({
      keanggotaanId: "k-hilang",
      jabatanPenugasanId: JP_ANGGOTA,
      tanggalEfektif: TGL,
    });
    assert.ok(!r1.ok && r1.error instanceof NotFoundError);

    const writtenMismatch = emptyWritten();
    const r2 = await new UbahJabatanPenugasanAnggota(
      fakePrisma({
        barisById: barisAktif({ timKerjaId: "tim-lain" }),
        written: writtenMismatch,
      }),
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
    const r1 = await new UbahJabatanPenugasanAnggota(
      fakePrisma({
        barisById: barisAktif({ tglSelesai: new Date("2026-03-01") }),
        written: writtenClosed,
      }),
    ).execute({
      keanggotaanId: "k-1",
      jabatanPenugasanId: JP_ANGGOTA,
      tanggalEfektif: TGL,
    });
    assert.ok(!r1.ok && r1.error instanceof ConflictError);

    const writtenTgl = emptyWritten();
    const r2 = await new UbahJabatanPenugasanAnggota(
      fakePrisma({
        barisById: barisAktif({ tglMulai: TGL }),
        written: writtenTgl,
      }),
    ).execute({
      keanggotaanId: "k-1",
      jabatanPenugasanId: JP_ANGGOTA,
      tanggalEfektif: TGL,
    });
    assert.ok(!r2.ok && r2.error instanceof ValidationError);
    assert.deepEqual(writtenTgl.creates, []);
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
    ...overrides,
  });

  it("Keluarkan: tglSelesai = tanggalEfektif", async () => {
    const written = emptyWritten();
    const prisma = fakePrisma({ barisById: barisAktif(), written });

    const result = await new KeluarkanPegawaiDariTim(prisma).execute({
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
    const result = await new KeluarkanPegawaiDariTim(
      fakePrisma({
        barisById: barisAktif({ tglSelesai: new Date("2026-03-01") }),
        written,
      }),
    ).execute({ keanggotaanId: "k-1", tanggalEfektif: TGL });

    assert.ok(!result.ok && result.error instanceof ConflictError);
    assert.deepEqual(written.updates, []);
  });

  it("tanggalEfektif < tglMulai → ValidationError", async () => {
    const written = emptyWritten();
    const result = await new KeluarkanPegawaiDariTim(
      fakePrisma({
        barisById: barisAktif({ tglMulai: new Date("2026-03-01T00:00:00.000Z") }),
        written,
      }),
    ).execute({ keanggotaanId: "k-1", tanggalEfektif: TGL });

    assert.ok(!result.ok && result.error instanceof ValidationError);
    assert.deepEqual(written.updates, []);
  });

  it("timKerjaId mismatch → NotFoundError; path cocok → sukses", async () => {
    const writtenMismatch = emptyWritten();
    const r1 = await new KeluarkanPegawaiDariTim(
      fakePrisma({
        barisById: barisAktif({ timKerjaId: "tim-lain" }),
        written: writtenMismatch,
      }),
    ).execute({
      keanggotaanId: "k-1",
      timKerjaId: TIM_SOSIAL,
      tanggalEfektif: TGL,
    });
    assert.ok(!r1.ok && r1.error instanceof NotFoundError);
    assert.deepEqual(writtenMismatch.updates, []);

    const writtenOk = emptyWritten();
    const r2 = await new KeluarkanPegawaiDariTim(
      fakePrisma({ barisById: barisAktif(), written: writtenOk }),
    ).execute({
      keanggotaanId: "k-1",
      timKerjaId: TIM_SOSIAL,
      tanggalEfektif: TGL,
    });
    assert.equal(r2.ok, true);
    assert.equal(writtenOk.updates.length, 1);
  });
});
