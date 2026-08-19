/**
 * Unit test: SaranPromosi (Stage 4, ADR 2026-08-03).
 *
 * - Penjaga: `koefisienTahunan` di `prisma/seed-data/jenjang-jabatan.json`
 *   HARUS menaik ketat per `kategori` — resolusi jenjang berikutnya
 *   bergantung pada invariant ini. Gagal keras kalau seed data berubah tanpa
 *   memperbarui aturan resolusi.
 * - Resolusi jenjang berikutnya per kategori, termasuk puncak kategori.
 * - Saran disembunyikan: jenjang null, `naik` null, sudah punya rencana di
 *   tahun itu.
 * - Formasi tujuan tidak ada di satker → saran tetap muncul dengan keterangan.
 * - Scope KEPALA kosong ([]) → hasil kosong eksplisit.
 * - SaranPromosi tidak pernah menulis apa pun.
 * - Test yang memilih tahun memin `currentYear` dan `clock`.
 */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, it } from "vitest";
import {
  SaranPromosi,
  resolveJenjangBerikutnya,
  type HitungSkenarioPort,
  type JenjangRow,
} from "../src/core/use-cases/abk/SaranPromosi";
import { KategoriJenjang, JenisSkenario } from "../src/generated/prisma/enums";
import type { PrismaClient } from "../src/generated/prisma/client";
import { ok, err } from "../src/shared-kernel/result";
import { NotFoundError } from "../src/core/errors/domain-error";

const FIXED_YEAR = 2026;
const currentYear = () => FIXED_YEAR;
const clock = () => new Date("2026-03-01T00:00:00.000Z");

// ── Penjaga monotonisitas seed data ─────────────────────────────────────────

describe("prisma/seed-data/jenjang-jabatan.json — koefisienTahunan monoton", () => {
  it("menaik ketat per kategori", () => {
    const raw = readFileSync(
      path.resolve(__dirname, "../prisma/seed-data/jenjang-jabatan.json"),
      "utf-8"
    );
    const rows: { nama: string; kategori: string; koefisienTahunan: number }[] =
      JSON.parse(raw);

    assert.ok(rows.length > 0, "seed jenjang-jabatan.json kosong");

    const byKategori = new Map<string, number[]>();
    for (const row of rows) {
      const list = byKategori.get(row.kategori) ?? [];
      list.push(row.koefisienTahunan);
      byKategori.set(row.kategori, list);
    }

    for (const [kategori, koefisienList] of byKategori) {
      for (let i = 1; i < koefisienList.length; i += 1) {
        assert.ok(
          koefisienList[i] > koefisienList[i - 1],
          `koefisienTahunan kategori ${kategori} tidak menaik ketat pada urutan seed ` +
            `(${koefisienList.join(", ")}) — SaranPromosi.resolveJenjangBerikutnya ` +
            `bergantung pada invariant ini; perbarui aturan resolusi bila seed ini berubah.`
        );
      }
    }
  });
});

// ── Fixture jenjang ──────────────────────────────────────────────────────────

const jjAhliPertama: JenjangRow = {
  id: "jj-ahli-pertama",
  nama: "Ahli Pertama",
  kategori: KategoriJenjang.KEAHLIAN,
  koefisienTahunan: 12.5,
};
const jjAhliMuda: JenjangRow = {
  id: "jj-ahli-muda",
  nama: "Ahli Muda",
  kategori: KategoriJenjang.KEAHLIAN,
  koefisienTahunan: 25.0,
};
const jjAhliMadya: JenjangRow = {
  id: "jj-ahli-madya",
  nama: "Ahli Madya",
  kategori: KategoriJenjang.KEAHLIAN,
  koefisienTahunan: 37.5,
};
const jjAhliUtama: JenjangRow = {
  id: "jj-ahli-utama",
  nama: "Ahli Utama",
  kategori: KategoriJenjang.KEAHLIAN,
  koefisienTahunan: 50.0,
};
const jjPemula: JenjangRow = {
  id: "jj-pemula",
  nama: "Pemula",
  kategori: KategoriJenjang.KETERAMPILAN,
  koefisienTahunan: 3.75,
};
const jjTerampil: JenjangRow = {
  id: "jj-terampil",
  nama: "Terampil",
  kategori: KategoriJenjang.KETERAMPILAN,
  koefisienTahunan: 5.0,
};
const jjPenyelia: JenjangRow = {
  id: "jj-penyelia",
  nama: "Penyelia",
  kategori: KategoriJenjang.KETERAMPILAN,
  koefisienTahunan: 25.0,
};

const SEMUA_JENJANG: JenjangRow[] = [
  jjAhliPertama,
  jjAhliMuda,
  jjAhliMadya,
  jjAhliUtama,
  jjPemula,
  jjTerampil,
  jjPenyelia,
];

describe("resolveJenjangBerikutnya", () => {
  it("mengambil koefisien terkecil yang lebih besar dalam kategori yang sama", () => {
    assert.equal(resolveJenjangBerikutnya(jjAhliPertama, SEMUA_JENJANG)?.id, jjAhliMuda.id);
    assert.equal(resolveJenjangBerikutnya(jjAhliMuda, SEMUA_JENJANG)?.id, jjAhliMadya.id);
    assert.equal(resolveJenjangBerikutnya(jjPemula, SEMUA_JENJANG)?.id, jjTerampil.id);
  });

  it("mengembalikan null di puncak kategori", () => {
    assert.equal(resolveJenjangBerikutnya(jjAhliUtama, SEMUA_JENJANG), null);
    assert.equal(resolveJenjangBerikutnya(jjPenyelia, SEMUA_JENJANG), null);
  });

  it("tidak melompat lintas kategori", () => {
    // Penyelia (KETERAMPILAN, 25) tidak boleh "naik" ke Ahli Muda (KEAHLIAN, 25)
    // walau koefisiennya sama — kategori berbeda.
    assert.equal(resolveJenjangBerikutnya(jjPenyelia, SEMUA_JENJANG), null);
  });
});

// ── Fake PrismaClient read-only + proxy anti-tulis ──────────────────────────

interface PegawaiFixture {
  id: string;
  namaLengkap: string;
  nip: string;
  unitKerjaId: string;
  jenjangJabatanId: string | null;
}

function readOnlyModel<T extends Record<string, unknown>>(methods: T): T {
  return new Proxy(methods, {
    get(target, prop: string) {
      if (prop in target) return (target as Record<string, unknown>)[prop];
      // Setiap method lain (create/update/delete/upsert/deleteMany/…) harus
      // gagal keras — SaranPromosi tidak boleh pernah menulis.
      return () => {
        throw new Error(`SaranPromosi tidak boleh memanggil "${String(prop)}"`);
      };
    },
  }) as T;
}

function buildPrisma(opts: {
  pegawai: PegawaiFixture[];
  jenjang?: JenjangRow[];
  rencana?: { pegawaiId: string; tahun: number; periodeId?: string | null }[];
  formasi?: { id: string; satkerId: string; jenjangJabatanId: string; namaJabatan: string }[];
  periode?: { id: string; tahun: number; semester: number }[];
  predikatBaikId?: string | null;
}): PrismaClient {
  const jenjang = opts.jenjang ?? SEMUA_JENJANG;
  const rencana = opts.rencana ?? [];
  const formasi = opts.formasi ?? [];
  const periode = opts.periode ?? [];

  return {
    pegawai: readOnlyModel({
      findMany: async () => opts.pegawai,
    }),
    jenjangJabatan: readOnlyModel({
      findMany: async () => jenjang,
    }),
    predikatSkp: readOnlyModel({
      findUnique: async () =>
        opts.predikatBaikId === undefined
          ? { id: "predikat-baik" }
          : opts.predikatBaikId === null
            ? null
            : { id: opts.predikatBaikId },
    }),
    rencanaPenugasan: readOnlyModel({
      findMany: async () => rencana,
    }),
    formasiJabatan: readOnlyModel({
      findMany: async () => formasi,
    }),
    periodePerencanaan: readOnlyModel({
      findMany: async () => periode,
    }),
  } as unknown as PrismaClient;
}

function hitungSkenarioStub(
  byPegawai: Record<string, { tahun: number; bulan: number } | null | "err">
): HitungSkenarioPort {
  return {
    async execute(input) {
      const naik = byPegawai[input.pegawaiId];
      if (naik === "err") return err(new NotFoundError("pegawai tidak ditemukan"));
      return ok({
        namaLengkap: "",
        jenis: JenisSkenario.FIXED_PREDIKAT,
        nilaiPakAwal: 0,
        batasAtas: 0,
        koefisienTahunan: 0,
        predikatAsumsiNama: "Baik",
        naik: naik ?? null,
        periodeUsulanTerdekat: null,
        totalBulan: 0,
        sisaAk: 0,
        proyeksi: [],
        lengkap: true,
        keterangan: [],
      });
    },
  };
}

const budi: PegawaiFixture = {
  id: "peg-budi",
  namaLengkap: "Budi",
  nip: "1",
  unitKerjaId: "satker-1",
  jenjangJabatanId: jjAhliPertama.id,
};

describe("SaranPromosi", () => {
  it("menyembunyikan saran untuk pegawai tanpa jenjang jabatan", async () => {
    // Query nyata memfilter `jenjangJabatanId: { not: null }`, jadi kasus
    // "tanpa jenjang" berarti findMany tidak mengembalikan baris itu sama
    // sekali — hasilnya kosong.
    const prisma = buildPrisma({ pegawai: [] });
    const useCase = new SaranPromosi(
      prisma,
      hitungSkenarioStub({}),
      currentYear,
      clock
    );
    const result = await useCase.execute();
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.deepEqual(result.value, []);
  });

  it("melewati pegawai yang jenjangJabatanId-nya tidak ditemukan di tabel jenjang (FK anomali)", async () => {
    const prisma = buildPrisma({
      pegawai: [{ ...budi, jenjangJabatanId: "jenjang-tidak-ada" }],
    });
    const useCase = new SaranPromosi(
      prisma,
      hitungSkenarioStub({ [budi.id]: { tahun: 2028, bulan: 1 } }),
      currentYear,
      clock
    );
    const result = await useCase.execute();
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.deepEqual(result.value, []);
  });

  it("menyembunyikan saran ketika naik null", async () => {
    const prisma = buildPrisma({ pegawai: [budi] });
    const useCase = new SaranPromosi(
      prisma,
      hitungSkenarioStub({ [budi.id]: null }),
      currentYear,
      clock
    );
    const result = await useCase.execute();
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.deepEqual(result.value, []);
  });

  it("menyembunyikan saran ketika pegawai sudah punya rencana di tahun itu", async () => {
    const prisma = buildPrisma({
      pegawai: [budi],
      rencana: [{ pegawaiId: budi.id, tahun: 2027 }],
    });
    const useCase = new SaranPromosi(
      prisma,
      hitungSkenarioStub({ [budi.id]: { tahun: 2027, bulan: 6 } }),
      currentYear,
      clock
    );
    const result = await useCase.execute();
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.deepEqual(result.value, []);
  });

  it("tetap memunculkan saran ketika rencana existing ada di PERIODE (semester) lain pada tahun yang sama", async () => {
    // budi sudah punya rencana di 2027 semester 1 ("p-s1"), tapi proyeksi
    // naiknya jatuh di semester 2 ("p-s2") — filter periode-scoped harus
    // tetap memunculkan saran ini, bukan menyembunyikannya seperti kalau
    // pengecekannya masih per-tahun penuh.
    const prisma = buildPrisma({
      pegawai: [budi],
      rencana: [{ pegawaiId: budi.id, tahun: 2027, periodeId: "p-s1" }],
      periode: [
        { id: "p-s1", tahun: 2027, semester: 1 },
        { id: "p-s2", tahun: 2027, semester: 2 },
      ],
    });
    const useCase = new SaranPromosi(
      prisma,
      hitungSkenarioStub({ [budi.id]: { tahun: 2027, bulan: 9 } }), // bulan 9 → semester 2
      currentYear,
      clock
    );
    const result = await useCase.execute();
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.value.length, 1);
    assert.equal(result.value[0].pegawaiId, budi.id);
  });

  it("menyembunyikan saran ketika rencana existing ada di PERIODE (semester) yang sama dengan proyeksi naik", async () => {
    const prisma = buildPrisma({
      pegawai: [budi],
      rencana: [{ pegawaiId: budi.id, tahun: 2027, periodeId: "p-s2" }],
      periode: [
        { id: "p-s1", tahun: 2027, semester: 1 },
        { id: "p-s2", tahun: 2027, semester: 2 },
      ],
    });
    const useCase = new SaranPromosi(
      prisma,
      hitungSkenarioStub({ [budi.id]: { tahun: 2027, bulan: 9 } }), // bulan 9 → semester 2
      currentYear,
      clock
    );
    const result = await useCase.execute();
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.deepEqual(result.value, []);
  });

  it("tetap memunculkan saran ketika formasi tujuan tidak ada di satker, dengan keterangan", async () => {
    const prisma = buildPrisma({
      pegawai: [budi],
      formasi: [], // tidak ada formasi Ahli Muda di satker-1
    });
    const useCase = new SaranPromosi(
      prisma,
      hitungSkenarioStub({ [budi.id]: { tahun: 2028, bulan: 3 } }),
      currentYear,
      clock
    );
    const result = await useCase.execute();
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.value.length, 1);
    const saran = result.value[0];
    assert.equal(saran.pegawaiId, budi.id);
    assert.equal(saran.jenjangSekarangNama, "Ahli Pertama");
    assert.equal(saran.jenjangTujuanNama, "Ahli Muda");
    assert.equal(saran.tahunPerkiraan, 2028);
    assert.equal(saran.formasiTujuanId, null);
    assert.ok(saran.keterangan.some((k) => k.includes("Belum ada formasi")));
  });

  it("mengisi formasiTujuanId ketika formasi tersedia di satker", async () => {
    const prisma = buildPrisma({
      pegawai: [budi],
      formasi: [
        {
          id: "formasi-ahli-muda-satker-1",
          satkerId: budi.unitKerjaId,
          jenjangJabatanId: jjAhliMuda.id,
          namaJabatan: "Statistisi Ahli Muda",
        },
      ],
    });
    const useCase = new SaranPromosi(
      prisma,
      hitungSkenarioStub({ [budi.id]: { tahun: 2028, bulan: 9 } }),
      currentYear,
      clock
    );
    const result = await useCase.execute();
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.value.length, 1);
    assert.equal(result.value[0].formasiTujuanId, "formasi-ahli-muda-satker-1");
    assert.deepEqual(result.value[0].keterangan, []);
  });

  it("scope KEPALA kosong ([]) menghasilkan hasil kosong tanpa menyentuh prisma", async () => {
    const prisma = readOnlyModel({}) as unknown as PrismaClient;
    const useCase = new SaranPromosi(
      prisma,
      hitungSkenarioStub({}),
      currentYear,
      clock
    );
    const result = await useCase.execute({ unitKerjaIds: [] });
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.deepEqual(result.value, []);
  });

  it("test tahun memin currentYear dan clock — bulanMulai dari clock, tahunMulai dari currentYear", async () => {
    let capturedInput: { tahunMulai: number; bulanMulai: number } | null = null;
    const prisma = buildPrisma({ pegawai: [budi] });
    const useCase = new SaranPromosi(
      prisma,
      {
        async execute(input) {
          capturedInput = { tahunMulai: input.tahunMulai, bulanMulai: input.bulanMulai };
          return ok({
            namaLengkap: "",
            jenis: JenisSkenario.FIXED_PREDIKAT,
            nilaiPakAwal: 0,
            batasAtas: 0,
            koefisienTahunan: 0,
            predikatAsumsiNama: "Baik",
            naik: null,
            periodeUsulanTerdekat: null,
            totalBulan: 0,
            sisaAk: 0,
            proyeksi: [],
            lengkap: true,
            keterangan: [],
          });
        },
      },
      () => 2030,
      () => new Date("2030-07-15T00:00:00.000Z")
    );
    await useCase.execute();
    assert.deepEqual(capturedInput, { tahunMulai: 2030, bulanMulai: 7 });
  });

  it("tidak pernah memanggil operasi tulis pada prisma", async () => {
    const prisma = buildPrisma({
      pegawai: [budi],
      formasi: [
        {
          id: "formasi-ahli-muda-satker-1",
          satkerId: budi.unitKerjaId,
          jenjangJabatanId: jjAhliMuda.id,
          namaJabatan: "Statistisi Ahli Muda",
        },
      ],
    });
    const useCase = new SaranPromosi(
      prisma,
      hitungSkenarioStub({ [budi.id]: { tahun: 2028, bulan: 9 } }),
      currentYear,
      clock
    );
    await useCase.execute();

    // Setiap model wajib menolak operasi tulis (Proxy readOnlyModel).
    for (const modelName of [
      "pegawai",
      "jenjangJabatan",
      "predikatSkp",
      "rencanaPenugasan",
      "formasiJabatan",
      "periodePerencanaan",
    ] as const) {
      const model = prisma[modelName] as unknown as { create: () => unknown };
      assert.throws(() => model.create(), /tidak boleh memanggil/);
    }
  });
});
