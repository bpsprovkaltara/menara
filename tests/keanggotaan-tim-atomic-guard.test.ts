import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import { ConflictError } from "../src/core/errors/domain-error";
import { PrismaKeanggotaanTimStore } from "../src/infrastructure/database/repositories/PrismaKeanggotaanTimStore";
import type { PrismaClient } from "../src/generated/prisma/client";

const TANGGAL = new Date("2026-09-25T00:00:00.000Z");

function buatPrismaDenganKetuaAktif(ketuaAktif = true) {
  const urutan: string[] = [];
  let createCount = 0;
  let updateCount = 0;
  let auditCount = 0;
  const tx = {
    timKerja: {
      async findFirst() {
        urutan.push("baca-tim");
        return {
          jabatanKetuaId: "jabatan-kepala",
          jabatanKetua: { nama: "Kepala Bagian Umum" },
          slot: [{ jabatanPenugasan: { kode: "KETUA" } }],
        };
      },
    },
    async $executeRaw() {
      urutan.push("lock");
      return 0;
    },
    pegawai: {
      async findFirst() {
        urutan.push("baca-pegawai");
        return {
          status: "AKTIF",
          unitKerjaId: "satker-1",
          jabatanId: "jabatan-kepala",
        };
      },
    },
    keanggotaanTim: {
      async findFirst() {
        urutan.push("baca-ketua-lain");
        return ketuaAktif ? { id: "ketua-lain" } : null;
      },
      async create({ data }: { data: typeof dataKetua }) {
        createCount += 1;
        urutan.push("create");
        return {
          ...data,
          id: "keanggotaan-baru",
          tglSelesai: null,
          createdAt: TANGGAL,
          updatedAt: TANGGAL,
        };
      },
      async update() {
        updateCount += 1;
        urutan.push("update");
        return {};
      },
    },
    auditLog: {
      async create() {
        auditCount += 1;
        urutan.push("audit");
        return {};
      },
    },
  };
  const prisma = {
    async $transaction<T>(callback: (transaction: typeof tx) => Promise<T>) {
      return callback(tx);
    },
  } as unknown as PrismaClient;
  return {
    store: new PrismaKeanggotaanTimStore(prisma),
    urutan,
    get createCount() { return createCount; },
    get updateCount() { return updateCount; },
    get auditCount() { return auditCount; },
  };
}

const dataKetua = {
  timKerjaId: "tim-organik",
  unitKerjaId: "satker-1",
  pegawaiId: "pegawai-calon",
  jabatanPenugasanId: "slot-ketua",
  sumber: "MANUAL" as const,
  tglMulai: TANGGAL,
  keterangan: null,
};

describe("guard atomik ketua tim organik", () => {
  it("create melanjutkan write dan audit sesudah lock bila tidak ada konflik", async () => {
    const deps = buatPrismaDenganKetuaAktif(false);

    const row = await deps.store.createDenganAudit(dataKetua, {
      action: "CREATE",
      actorId: null,
      before: null,
      after: null,
    });

    assert.equal(row.id, "keanggotaan-baru");
    assert.ok(deps.urutan.indexOf("lock") < deps.urutan.indexOf("create"));
    assert.ok(deps.urutan.indexOf("create") < deps.urutan.indexOf("audit"));
    assert.equal(deps.createCount, 1);
    assert.equal(deps.auditCount, 1);
  });

  it("create mengunci tim+satker sebelum re-check dan membatalkan konflik", async () => {
    const deps = buatPrismaDenganKetuaAktif();

    await assert.rejects(
      () =>
        deps.store.createDenganAudit(dataKetua, {
          action: "CREATE",
          actorId: null,
          before: null,
          after: null,
        }),
      (error) =>
        error instanceof ConflictError && /Kepala Bagian Umum/.test(error.message),
    );

    assert.ok(deps.urutan.indexOf("lock") < deps.urutan.indexOf("baca-ketua-lain"));
    assert.equal(deps.createCount, 0);
  });

  it("ganti jabatan mengunci dan menolak sebelum menutup baris lama", async () => {
    const deps = buatPrismaDenganKetuaAktif();

    await assert.rejects(
      () =>
        deps.store.gantiJabatanDenganAudit(
          "baris-lama",
          {
            tglTutup: new Date("2026-09-24T00:00:00.000Z"),
            barisBaru: {
              timKerjaId: dataKetua.timKerjaId,
              unitKerjaId: dataKetua.unitKerjaId,
              pegawaiId: dataKetua.pegawaiId,
              jabatanPenugasanId: dataKetua.jabatanPenugasanId,
              sumber: dataKetua.sumber,
              tglMulai: dataKetua.tglMulai,
            },
          },
          {
            actorId: null,
            tutup: { before: null, after: null, catatan: null },
            buka: { after: null, catatan: null },
          },
        ),
      ConflictError,
    );

    assert.ok(deps.urutan.indexOf("lock") < deps.urutan.indexOf("baca-ketua-lain"));
    assert.equal(deps.updateCount, 0);
    assert.equal(deps.createCount, 0);
  });
});
