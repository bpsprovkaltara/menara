/**
 * Unit test: NotifikasiRingkasan — notifikasi in-app DERIVED (tanpa tabel
 * baru). Fokus: mapping href per role, filter count > 0, total, dan scoping
 * unitKerjaIds KEPALA lewat pegawai.unitKerjaId (konsisten dengan
 * PrismaUsulanKenaikanPangkatRepository & halaman /kepala/persetujuan).
 */

import assert from "node:assert/strict";
import { describe, it } from "vitest";
import { NotifikasiRingkasan } from "../src/core/use-cases/dashboard/NotifikasiRingkasan";
import { AgendaKepegawaian } from "../src/core/use-cases/dashboard/AgendaKepegawaian";
import { RingkasanKenaikanPangkat } from "../src/core/use-cases/pak/RingkasanKenaikanPangkat";
import type { IPakQuery } from "../src/core/repositories/IPakQuery";
import { AppRole, type PrismaClient } from "../src/generated/prisma/client";

type PegawaiFindManyWhere = Record<string, unknown>;

function pegawaiDekatPensiun() {
  // Lahir sehingga tanggal pensiun (lahir + 58 tahun) jatuh ~2 bulan dari
  // sekarang — masuk window "≤ 6 bulan" AgendaKepegawaian, terlepas dari
  // kapan test ini benar-benar dijalankan.
  const pensiunDate = new Date();
  pensiunDate.setMonth(pensiunDate.getMonth() + 2);
  const tanggalLahir = new Date(pensiunDate);
  tanggalLahir.setFullYear(tanggalLahir.getFullYear() - 58);
  return { namaLengkap: "Budi", tanggalLahir, jenisJabatan: "PELAKSANA" };
}

function fakePrisma(opts: {
  periodeAktif: number;
  usulanMenunggu: number;
  pensiunRows: Array<{ namaLengkap: string; tanggalLahir: Date; jenisJabatan: string }>;
  onUsulanWhere?: (where: unknown) => void;
  onPensiunWhere?: (where: PegawaiFindManyWhere) => void;
}): PrismaClient {
  return {
    periodeKenaikanPangkat: {
      count: async () => opts.periodeAktif,
    },
    usulanKenaikanPangkat: {
      count: async ({ where }: { where: unknown }) => {
        opts.onUsulanWhere?.(where);
        return opts.usulanMenunggu;
      },
    },
    predikatSkp: {
      findUnique: async () => ({ pengali: 1 }),
    },
    pegawai: {
      findMany: async ({ where }: { where: PegawaiFindManyWhere }) => {
        // AgendaKepegawaian: kandidat pensiun.
        if ("tanggalLahir" in where) {
          opts.onPensiunWhere?.(where);
          return opts.pensiunRows;
        }
        return [];
      },
    },
  } as unknown as PrismaClient;
}

/** Port PAK kosong — RingkasanKenaikanPangkat menghasilkan bucket 0 di semua test ini. */
function makeNotifikasi(prisma: PrismaClient): NotifikasiRingkasan {
  const pakQuery = {
    findPredikatBaik: async () => ({ nama: "Baik", pengali: 1 }),
    loadRingkasanJf: async () => [],
  } as unknown as IPakQuery;
  const ringkasanKp = new RingkasanKenaikanPangkat(pakQuery);
  return new NotifikasiRingkasan(
    prisma,
    new AgendaKepegawaian(prisma, ringkasanKp)
  );
}

describe("NotifikasiRingkasan", () => {
  it("ADMIN: 3 jenis item (kp-layak=0 disaring), href modul kenaikan pangkat, total benar", async () => {
    const usulanWheres: unknown[] = [];
    const prisma = fakePrisma({
      periodeAktif: 2,
      usulanMenunggu: 3,
      pensiunRows: [pegawaiDekatPensiun()],
      onUsulanWhere: (w) => usulanWheres.push(w),
    });

    const result = await makeNotifikasi(prisma).execute({
      role: AppRole.ADMIN,
      unitKerjaIds: null,
    });

    assert.equal(result.ok, true);
    if (!result.ok) return;

    const { items, total } = result.value;
    assert.equal(items.length, 3);
    assert.equal(items.some((i) => i.key === "kp-layak"), false);
    assert.equal(total, 6); // 2 + 3 + 1

    const byKey = Object.fromEntries(items.map((i) => [i.key, i]));
    assert.equal(byKey["periode-kp-aktif"].href, "/kenaikan-pangkat/periode");
    assert.equal(byKey["periode-kp-aktif"].count, 2);
    assert.equal(byKey["usulan-menunggu"].href, "/kenaikan-pangkat/usulan");
    assert.equal(byKey["usulan-menunggu"].count, 3);
    assert.equal(byKey["pensiun-dekat"].href, "/kenaikan-pangkat");
    assert.equal(byKey["pensiun-dekat"].count, 1);

    // ADMIN/SUPERADMIN tidak berscope — where usulan tidak boleh membawa filter pegawai.
    assert.equal((usulanWheres[0] as Record<string, unknown>).pegawai, undefined);
  });

  it("KEPALA: href halaman kepala, unitKerjaIds masuk ke where usulan & pensiun", async () => {
    const unitKerjaIds = ["unit-a", "unit-b"];
    const usulanWheres: unknown[] = [];
    const pensiunWheres: PegawaiFindManyWhere[] = [];
    const prisma = fakePrisma({
      periodeAktif: 1,
      usulanMenunggu: 4,
      pensiunRows: [pegawaiDekatPensiun()],
      onUsulanWhere: (w) => usulanWheres.push(w),
      onPensiunWhere: (w) => pensiunWheres.push(w),
    });

    const result = await makeNotifikasi(prisma).execute({
      role: AppRole.KEPALA,
      unitKerjaIds,
    });

    assert.equal(result.ok, true);
    if (!result.ok) return;

    const { items, total } = result.value;
    const byKey = Object.fromEntries(items.map((i) => [i.key, i]));
    assert.equal(byKey["periode-kp-aktif"].href, "/kepala/persetujuan");
    assert.equal(byKey["usulan-menunggu"].href, "/kepala/persetujuan");
    assert.equal(byKey["pensiun-dekat"].href, "/kepala/pegawai");
    assert.equal(total, 1 + 4 + 1);

    // Scoping: usulan menunggu difilter lewat relasi pegawai.unitKerjaId —
    // konsisten dengan PrismaUsulanKenaikanPangkatRepository.findAll.
    const usulanWhere = usulanWheres[0] as {
      pegawai?: { unitKerjaId?: { in: string[] } };
    };
    assert.deepEqual(usulanWhere.pegawai?.unitKerjaId?.in, unitKerjaIds);

    // Scoping: kandidat pensiun difilter langsung di tabel pegawai.
    const pensiunWhere = pensiunWheres[0] as { unitKerjaId?: { in: string[] } };
    assert.deepEqual(pensiunWhere.unitKerjaId?.in, unitKerjaIds);
  });

  it("semua item 0 → items kosong, total 0", async () => {
    const prisma = fakePrisma({
      periodeAktif: 0,
      usulanMenunggu: 0,
      pensiunRows: [],
    });

    const result = await makeNotifikasi(prisma).execute({
      role: AppRole.SUPER_ADMIN,
      unitKerjaIds: null,
    });

    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.deepEqual(result.value.items, []);
    assert.equal(result.value.total, 0);
  });
});
