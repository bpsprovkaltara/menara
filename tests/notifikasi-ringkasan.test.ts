/**
 * Unit test: NotifikasiRingkasan — notifikasi in-app DERIVED (tanpa tabel
 * baru). Fokus: mapping href per role, filter count > 0, total, dan
 * penerusan scoping unitKerjaIds KEPALA ke port (usulan lewat relasi
 * pegawai.unitKerjaId di implementasi — konsisten dengan
 * PrismaUsulanKpStore & halaman /kepala/persetujuan).
 */

import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import { NotifikasiRingkasan } from "../src/core/use-cases/dashboard/NotifikasiRingkasan";
import { AgendaKepegawaian } from "../src/core/use-cases/dashboard/AgendaKepegawaian";
import { RingkasanKenaikanPangkat } from "../src/core/use-cases/pak/RingkasanKenaikanPangkat";
import type { IPakQuery } from "../src/core/repositories/IPakQuery";
import type { IDashboardQuery } from "../src/core/repositories/IDashboardQuery";
import { AppRole } from "../src/generated/prisma/client";

function pegawaiDekatPensiun() {
  // Lahir sehingga tanggal pensiun (lahir + 58 tahun) jatuh ~2 bulan dari
  // sekarang — masuk window "≤ 6 bulan" AgendaKepegawaian, terlepas dari
  // kapan test ini benar-benar dijalankan.
  const pensiunDate = new Date();
  pensiunDate.setMonth(pensiunDate.getMonth() + 2);
  const tanggalLahir = new Date(pensiunDate);
  tanggalLahir.setFullYear(tanggalLahir.getFullYear() - 58);
  return {
    namaLengkap: "Budi",
    tanggalLahir,
    jenisJabatan: "PELAKSANA",
    unitKerja: { name: "BPS Kabupaten Malinau" },
  };
}

function fakeDashboardQuery(opts: {
  periodeAktif: number;
  usulanMenunggu: number;
  pensiunRows: Array<ReturnType<typeof pegawaiDekatPensiun>>;
  onUsulanScope?: (unitKerjaIds: string[] | undefined) => void;
  onPensiunScope?: (unitKerjaIds: string[] | undefined) => void;
}): IDashboardQuery {
  return {
    countPeriodeKpAktif: async () => opts.periodeAktif,
    countUsulanSiapVerifikasi: async (unitKerjaIds?: string[]) => {
      opts.onUsulanScope?.(unitKerjaIds);
      return opts.usulanMenunggu;
    },
    listPegawaiAktifPensiun: async (unitKerjaIds?: string[]) => {
      opts.onPensiunScope?.(unitKerjaIds);
      return opts.pensiunRows;
    },
    listNamaPegawaiByIds: async () => [],
    listPeriodeKpMendatang: async () => [],
  } as unknown as IDashboardQuery;
}

/** Port PAK kosong — RingkasanKenaikanPangkat menghasilkan bucket 0 di semua test ini. */
function makeNotifikasi(query: IDashboardQuery): NotifikasiRingkasan {
  const pakQuery = {
    findPredikatBaik: async () => ({ nama: "Baik", pengali: 1 }),
    loadRingkasanJf: async () => [],
  } as unknown as IPakQuery;
  const ringkasanKp = new RingkasanKenaikanPangkat(pakQuery);
  return new NotifikasiRingkasan(
    query,
    new AgendaKepegawaian(query, ringkasanKp)
  );
}

describe("NotifikasiRingkasan", () => {
  it("ADMIN: 3 jenis item (kp-layak=0 disaring), href modul kenaikan pangkat, total benar", async () => {
    const usulanScopes: Array<string[] | undefined> = [];
    const query = fakeDashboardQuery({
      periodeAktif: 2,
      usulanMenunggu: 3,
      pensiunRows: [pegawaiDekatPensiun()],
      onUsulanScope: (unitKerjaIds) => usulanScopes.push(unitKerjaIds),
    });

    const result = await makeNotifikasi(query).execute({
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

    // ADMIN/SUPERADMIN tidak berscope — port menerima undefined.
    assert.equal(usulanScopes[0], undefined);
  });

  it("KEPALA: href halaman kepala, unitKerjaIds diteruskan ke usulan & pensiun", async () => {
    const unitKerjaIds = ["unit-a", "unit-b"];
    const usulanScopes: Array<string[] | undefined> = [];
    const pensiunScopes: Array<string[] | undefined> = [];
    const query = fakeDashboardQuery({
      periodeAktif: 1,
      usulanMenunggu: 4,
      pensiunRows: [pegawaiDekatPensiun()],
      onUsulanScope: (unitKerjaIds) => usulanScopes.push(unitKerjaIds),
      onPensiunScope: (unitKerjaIds) => pensiunScopes.push(unitKerjaIds),
    });

    const result = await makeNotifikasi(query).execute({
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

    // Scoping diteruskan utuh ke port — usulan & kandidat pensiun.
    assert.deepEqual(usulanScopes[0], unitKerjaIds);
    assert.deepEqual(pensiunScopes[0], unitKerjaIds);
  });

  it("semua item 0 → items kosong, total 0", async () => {
    const query = fakeDashboardQuery({
      periodeAktif: 0,
      usulanMenunggu: 0,
      pensiunRows: [],
    });

    const result = await makeNotifikasi(query).execute({
      role: AppRole.SUPER_ADMIN,
      unitKerjaIds: null,
    });

    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.deepEqual(result.value.items, []);
    assert.equal(result.value.total, 0);
  });
});
