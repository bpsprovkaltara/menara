/**
 * PrismaUsulanKpStore — tulis kondisional (CAS) status usulan dengan fake tx.
 * Tanpa DB: mengunci bahwa `updateMany` memakai predikat status sumber, bahwa
 * `count === 0` menghentikan riwayat + audit sebelum tertulis, dan bahwa hasil
 * dipetakan menjadi entity.
 */
import assert from "node:assert/strict";
import { describe, it, vi } from "bun:test";

import type { PrismaClient } from "../src/generated/prisma/client";
import { PrismaUsulanKpStore } from "../src/infrastructure/database/repositories/PrismaUsulanKpStore";
import { UsulanKenaikanPangkat } from "../src/core/entities/UsulanKenaikanPangkat";

function rawRow(statusUsulan: string) {
  return {
    id: "u1",
    pegawaiId: "p1",
    periodeId: null,
    golonganAwalId: null,
    golonganTujuanId: null,
    akSaatUsul: 10,
    statusAk: true,
    statusDokumen: "LENGKAP",
    statusUjiKompetensi: "TIDAK_PERLU",
    statusUsulan,
    pegawaiNipSnapshot: "197001012000121001",
    pegawaiNamaSnapshot: "Pegawai Uji",
    golonganAwalKodeSnapshot: null,
    golonganTujuanKodeSnapshot: null,
    periodeNamaSnapshot: null,
    periodeTanggalEfektifSnapshot: null,
    akFormulaVersion: "v1",
    computedAt: new Date("2026-01-01"),
    catatanVerifikator: null,
    createdBy: null,
    updatedBy: null,
    createdAt: new Date("2026-01-01"),
    updatedAt: new Date("2026-01-01"),
    golonganAwal: null,
    golonganTujuan: null,
    periode: null,
    pegawai: { namaLengkap: "Pegawai Uji", nip: "197001012000121001" },
  };
}

function makeStore(opts: { count?: number; found?: ReturnType<typeof rawRow> | null }) {
  const tx = {
    usulanKenaikanPangkat: {
      updateMany: vi.fn(async () => ({ count: opts.count ?? 1 })),
      findUnique: vi.fn(async () => opts.found ?? null),
      update: vi.fn(async () => rawRow("DITOLAK")),
    },
    usulanStatusHistory: { create: vi.fn(async () => ({})) },
    auditLog: { create: vi.fn(async () => ({})) },
  };
  const prisma = {
    $transaction: async (cb: (t: typeof tx) => Promise<unknown>) => cb(tx),
  };
  return {
    tx,
    store: new PrismaUsulanKpStore(prisma as unknown as PrismaClient),
  };
}

const data = {
  statusUsulan: "SIAP_USUL" as const,
  akSaatUsul: 10,
  statusAk: true,
  updatedBy: "u-admin",
};
const riwayat = {
  fromStatus: "SIAP_VERIFIKASI" as const,
  toStatus: "SIAP_USUL" as const,
  actorId: "u-admin",
  catatan: null,
};
const audit = { action: "STATUS" as const, actorId: "u-admin" };

describe("PrismaUsulanKpStore.ubahStatusDenganRiwayatAudit", () => {
  it("status sudah bergeser (count 0) → null, tanpa riwayat dan audit", async () => {
    const { store, tx } = makeStore({ count: 0 });
    const hasil = await store.ubahStatusDenganRiwayatAudit(
      "u1",
      "SIAP_VERIFIKASI",
      data,
      riwayat,
      audit
    );
    assert.equal(hasil, null);
    assert.equal(tx.usulanStatusHistory.create.mock.calls.length, 0);
    assert.equal(tx.auditLog.create.mock.calls.length, 0);
    assert.equal(tx.usulanKenaikanPangkat.findUnique.mock.calls.length, 0);
  });

  it("updateMany dikondisikan pada id dan status sumber", async () => {
    const { store, tx } = makeStore({ count: 0 });
    await store.ubahStatusDenganRiwayatAudit("u1", "SIAP_VERIFIKASI", data, riwayat, audit);
    const arg = tx.usulanKenaikanPangkat.updateMany.mock.calls[0] as unknown as [
      { where: unknown; data: { updatedAt?: unknown } },
    ];
    assert.deepEqual(arg[0].where, { id: "u1", statusUsulan: "SIAP_VERIFIKASI" });
    assert.ok(arg[0].data.updatedAt instanceof Date);
  });

  it("count 1 → entity berstatus baru; riwayat dan audit tepat sekali, sesudah updateMany", async () => {
    const { store, tx } = makeStore({ count: 1, found: rawRow("SIAP_USUL") });
    const hasil = await store.ubahStatusDenganRiwayatAudit(
      "u1",
      "SIAP_VERIFIKASI",
      data,
      riwayat,
      audit
    );
    assert.ok(hasil instanceof UsulanKenaikanPangkat);
    assert.equal(hasil.statusUsulan, "SIAP_USUL");
    assert.equal(tx.usulanStatusHistory.create.mock.calls.length, 1);
    assert.equal(tx.auditLog.create.mock.calls.length, 1);
    const urutan = (m: { mock: { invocationCallOrder: number[] } }) =>
      m.mock.invocationCallOrder[0];
    assert.ok(
      urutan(tx.usulanKenaikanPangkat.updateMany) < urutan(tx.usulanStatusHistory.create)
    );
  });

  it("riwayat null → tidak menulis riwayat tapi tetap audit", async () => {
    const { store, tx } = makeStore({ count: 1, found: rawRow("SIAP_USUL") });
    await store.ubahStatusDenganRiwayatAudit("u1", "SIAP_VERIFIKASI", data, null, audit);
    assert.equal(tx.usulanStatusHistory.create.mock.calls.length, 0);
    assert.equal(tx.auditLog.create.mock.calls.length, 1);
  });
});

describe("PrismaUsulanKpStore.updateDenganAudit", () => {
  it("memetakan hasil update (include) tanpa findUnique terpisah", async () => {
    const { store, tx } = makeStore({});
    const hasil = await store.updateDenganAudit("u1", { statusUsulan: "DITOLAK" }, {
      action: "UPDATE",
      actorId: "u-admin",
    });
    assert.ok(hasil instanceof UsulanKenaikanPangkat);
    assert.equal(hasil.statusUsulan, "DITOLAK");
    assert.equal(tx.usulanKenaikanPangkat.findUnique.mock.calls.length, 0);
    assert.equal(tx.auditLog.create.mock.calls.length, 1);
  });
});
