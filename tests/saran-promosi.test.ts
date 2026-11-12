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
 * - Port query SaranPromosi hanya punya metode baca.
 * - Test yang memilih tahun memin `currentYear` dan `clock`.
 */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, it } from "bun:test";
import {
  SaranPromosi,
  resolveJenjangBerikutnya,
  type HitungSkenarioPort,
  type JenjangRow,
} from "../src/core/use-cases/abk/SaranPromosi";
import type { SkenarioHasilProyeksi } from "../src/core/use-cases/skenario-proyeksi/HitungSkenarioProyeksi";
import { KategoriJenjang, JenisSkenario } from "../src/generated/prisma/enums";
import type { IAbkQuery } from "../src/core/repositories/IAbkQuery";
import { ok } from "../src/shared-kernel/result";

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

// ── Fake IAbkQuery read-only + proxy anti-metode-tak-dikenal ────────────────

interface PegawaiFixture {
  id: string;
  namaLengkap: string;
  nip: string;
  unitKerjaId: string;
  jenjangJabatanId: string | null;
}

function readOnlyFake<T extends Record<string, unknown>>(methods: T): T {
  return new Proxy(methods, {
    get(target, prop: string) {
      if (prop in target) return (target as Record<string, unknown>)[prop];
      // Metode apa pun di luar daftar baca harus gagal keras — invariant
      // advisory SaranPromosi (tidak pernah menulis) dijaga di permukaan port.
      return () => {
        throw new Error(`SaranPromosi tidak boleh memanggil "${String(prop)}"`);
      };
    },
  }) as T;
}

function buildQuery(opts: {
  pegawai: PegawaiFixture[];
  jenjang?: JenjangRow[];
  rencana?: { pegawaiId: string; tahun: number; periodeId?: string | null }[];
  formasi?: {
    id: string;
    satkerId: string;
    jenjangJabatanId: string;
  }[];
  periode?: { id: string; tahun: number; semester: number }[];
  periodeKp?: { id: string; nama: string; tahun: number; tanggalEfektif: Date; aktif?: boolean }[];
  predikatBaikId?: string | null;
}): IAbkQuery {
  const jenjang = opts.jenjang ?? SEMUA_JENJANG;
  const rencana = opts.rencana ?? [];
  const formasi = opts.formasi ?? [];
  const periode = opts.periode ?? [];
  const periodeKp = opts.periodeKp ?? [];

  return readOnlyFake({
    // Fake memfilter `pegawaiIds` × `unitKerjaIds` di sisi fixture (meniru
    // where AND implementasi Prisma) — cukup untuk menguji interaksi kedua
    // filter (scope KEPALA × baris halaman aktif).
    async findPegawaiBerjenjang(filter: {
      unitKerjaIds?: string[];
      pegawaiIds?: string[];
    }) {
      let rows = opts.pegawai.filter((p) => p.jenjangJabatanId !== null);
      if (filter.unitKerjaIds) {
        const units = new Set(filter.unitKerjaIds);
        rows = rows.filter((p) => units.has(p.unitKerjaId));
      }
      if (filter.pegawaiIds) {
        const ids = new Set(filter.pegawaiIds);
        rows = rows.filter((p) => ids.has(p.id));
      }
      return rows.map((p) => ({ ...p, jenjangJabatanId: p.jenjangJabatanId as string }));
    },
    async listJenjang() {
      return jenjang;
    },
    async findPredikatBaikId() {
      return opts.predikatBaikId === undefined
        ? { id: "predikat-baik" }
        : opts.predikatBaikId === null
          ? null
          : { id: opts.predikatBaikId };
    },
    async findRencanaByPegawaiIds() {
      return rencana;
    },
    async findFormasiByJenjangDanSatker() {
      return formasi;
    },
    async findPeriodeByTuples() {
      return periode;
    },
    async findPeriodeKpAktif() {
      return periodeKp.filter((p) => p.aktif !== false);
    },
  } as unknown as Record<string, unknown>) as unknown as IAbkQuery;
}

function hitungSkenarioStub(
  byPegawai: Record<string, { tahun: number; bulan: number } | null | undefined>
): HitungSkenarioPort {
  return {
    async executeBatch(input) {
      const hasil = new Map<string, SkenarioHasilProyeksi>();
      for (const pegawaiId of input.pegawaiIds) {
        const naik = byPegawai[pegawaiId];
        // Kunci absen dari `byPegawai` (undefined) = pegawai tidak ditemukan
        // di jalur batch — setara `NotFoundError` per-pegawai yang di-skip
        // pemanggil `execute` sebelum refactor.
        if (naik === undefined) continue;
        hasil.set(pegawaiId, {
          namaLengkap: "",
          jenis: JenisSkenario.FIXED_PREDIKAT,
          nilaiPakAwal: 0,
          batasAtas: 0,
          koefisienTahunan: 0,
          predikatAsumsiNama: "Baik",
          naik,
          periodeUsulanTerdekat: null,
          totalBulan: 0,
          sisaAk: 0,
          proyeksi: [],
          lengkap: true,
          keterangan: [],
        });
      }
      return ok(hasil);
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
    // "tanpa jenjang" berarti query tidak mengembalikan baris itu sama
    // sekali — hasilnya kosong.
    const query = buildQuery({ pegawai: [] });
    const useCase = new SaranPromosi(
      query,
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
    const query = buildQuery({
      pegawai: [{ ...budi, jenjangJabatanId: "jenjang-tidak-ada" }],
    });
    const useCase = new SaranPromosi(
      query,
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
    const query = buildQuery({ pegawai: [budi] });
    const useCase = new SaranPromosi(
      query,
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
    const query = buildQuery({
      pegawai: [budi],
      rencana: [{ pegawaiId: budi.id, tahun: 2027 }],
    });
    const useCase = new SaranPromosi(
      query,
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
    const query = buildQuery({
      pegawai: [budi],
      rencana: [{ pegawaiId: budi.id, tahun: 2027, periodeId: "p-s1" }],
      periode: [
        { id: "p-s1", tahun: 2027, semester: 1 },
        { id: "p-s2", tahun: 2027, semester: 2 },
      ],
    });
    const useCase = new SaranPromosi(
      query,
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
    const query = buildQuery({
      pegawai: [budi],
      rencana: [{ pegawaiId: budi.id, tahun: 2027, periodeId: "p-s2" }],
      periode: [
        { id: "p-s1", tahun: 2027, semester: 1 },
        { id: "p-s2", tahun: 2027, semester: 2 },
      ],
    });
    const useCase = new SaranPromosi(
      query,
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
    const query = buildQuery({
      pegawai: [budi],
      formasi: [], // tidak ada formasi Ahli Muda di satker-1
    });
    const useCase = new SaranPromosi(
      query,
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
    const query = buildQuery({
      pegawai: [budi],
      formasi: [
        {
          id: "formasi-ahli-muda-satker-1",
          satkerId: budi.unitKerjaId,
          jenjangJabatanId: jjAhliMuda.id,
        },
      ],
    });
    const useCase = new SaranPromosi(
      query,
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

  it("scope KEPALA kosong ([]) menghasilkan hasil kosong tanpa menyentuh query", async () => {
    const query = readOnlyFake({}) as unknown as IAbkQuery;
    const useCase = new SaranPromosi(
      query,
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
    const query = buildQuery({ pegawai: [budi] });
    const useCase = new SaranPromosi(
      query,
      {
        async executeBatch(input) {
          capturedInput = { tahunMulai: input.tahunMulai, bulanMulai: input.bulanMulai };
          return ok(new Map()); // kandidat kosong, cukup untuk menangkap input
        },
      },
      () => 2030,
      () => new Date("2030-07-15T00:00:00.000Z")
    );
    await useCase.execute();
    assert.deepEqual(capturedInput, { tahunMulai: 2030, bulanMulai: 7 });
  });

  it("tidak pernah memanggil metode di luar permukaan baca port", async () => {
    const query = buildQuery({
      pegawai: [budi],
      formasi: [
        {
          id: "formasi-ahli-muda-satker-1",
          satkerId: budi.unitKerjaId,
          jenjangJabatanId: jjAhliMuda.id,
        },
      ],
    });
    const useCase = new SaranPromosi(
      query,
      hitungSkenarioStub({ [budi.id]: { tahun: 2028, bulan: 9 } }),
      currentYear,
      clock
    );
    await useCase.execute();

    // Proxy readOnlyFake menolak setiap metode di luar daftar baca port.
    const port = query as unknown as Record<string, unknown>;
    for (const writeMethod of ["create", "update", "delete", "upsert"] as const) {
      assert.throws(
        () => (port[writeMethod] as () => unknown)(),
        /tidak boleh memanggil/
      );
    }
  });
});

// ── pegawaiIds — persempit ke baris halaman aktif (perf fix) ───────────────

describe("SaranPromosi — pegawaiIds", () => {
  const siti: PegawaiFixture = {
    id: "peg-siti",
    namaLengkap: "Siti",
    nip: "2",
    unitKerjaId: "satker-2",
    jenjangJabatanId: jjAhliPertama.id,
  };

  it("pegawaiIds mempersempit hasil ke pegawai yang disebut", async () => {
    const query = buildQuery({ pegawai: [budi, siti] });
    const useCase = new SaranPromosi(
      query,
      hitungSkenarioStub({
        [budi.id]: { tahun: 2028, bulan: 1 },
        [siti.id]: { tahun: 2028, bulan: 2 },
      }),
      currentYear,
      clock
    );
    const result = await useCase.execute({ pegawaiIds: [budi.id] });
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.value.length, 1);
    assert.equal(result.value[0].pegawaiId, budi.id);
  });

  it("pegawaiIds: [] menghasilkan ok([]) tanpa query tak terbatas", async () => {
    const query = readOnlyFake({}) as unknown as IAbkQuery;
    const useCase = new SaranPromosi(
      query,
      hitungSkenarioStub({}),
      currentYear,
      clock
    );
    const result = await useCase.execute({ pegawaiIds: [] });
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.deepEqual(result.value, []);
  });

  it("pegawaiIds dikombinasikan dengan unitKerjaIds: pegawai di luar scope KEPALA tetap tersaring walau id-nya disebut", async () => {
    const query = buildQuery({ pegawai: [budi, siti] });
    const useCase = new SaranPromosi(
      query,
      hitungSkenarioStub({
        [budi.id]: { tahun: 2028, bulan: 1 },
        [siti.id]: { tahun: 2028, bulan: 2 },
      }),
      currentYear,
      clock
    );
    // siti disebut eksplisit di pegawaiIds, tapi scope KEPALA (unitKerjaIds)
    // hanya mencakup satker-1 (satker budi) — siti (satker-2) harus tetap
    // tersaring oleh AND kedua filter, bukan hanya salah satunya.
    const result = await useCase.execute({
      unitKerjaIds: ["satker-1"],
      pegawaiIds: [budi.id, siti.id],
    });
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.value.length, 1);
    assert.equal(result.value[0].pegawaiId, budi.id);
  });
});

// ── periodeUsulanKp — reuse cariPeriodeUsulanTerdekat (Bagian 2) ───────────

describe("SaranPromosi — periodeUsulanKp", () => {
  const periodeApril = {
    id: "kp-april",
    nama: "Periode April 2026",
    tahun: 2026,
    tanggalEfektif: new Date("2026-04-01T00:00:00.000Z"),
  };
  const periodeJuli = {
    id: "kp-juli",
    nama: "Periode Juli 2026",
    tahun: 2026,
    tanggalEfektif: new Date("2026-07-01T00:00:00.000Z"),
  };
  const periodeOktober = {
    id: "kp-oktober",
    nama: "Periode Oktober 2026",
    tahun: 2026,
    tanggalEfektif: new Date("2026-10-01T00:00:00.000Z"),
  };

  it("perkiraan naik Mei 2026 → terpilih Periode Juli 2026 (bukan April yang sudah lewat, bukan Oktober)", async () => {
    const query = buildQuery({
      pegawai: [budi],
      periodeKp: [periodeApril, periodeJuli, periodeOktober],
    });
    const useCase = new SaranPromosi(
      query,
      hitungSkenarioStub({ [budi.id]: { tahun: 2026, bulan: 5 } }),
      currentYear,
      clock
    );
    const result = await useCase.execute();
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.value.length, 1);
    assert.deepEqual(result.value[0].periodeUsulanKp, {
      id: periodeJuli.id,
      nama: periodeJuli.nama,
      tanggalEfektif: periodeJuli.tanggalEfektif,
    });
  });

  it("tidak ada periode KP setelah bulan perkiraan → periodeUsulanKp null", async () => {
    const query = buildQuery({
      pegawai: [budi],
      periodeKp: [periodeApril, periodeJuli, periodeOktober],
    });
    const useCase = new SaranPromosi(
      query,
      hitungSkenarioStub({ [budi.id]: { tahun: 2026, bulan: 11 } }),
      currentYear,
      clock
    );
    const result = await useCase.execute();
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.value.length, 1);
    assert.equal(result.value[0].periodeUsulanKp, null);
  });

  it("periode KP aktif: false diabaikan — tidak dipilih sebagai periode usulan", async () => {
    const query = buildQuery({
      pegawai: [budi],
      periodeKp: [
        periodeJuli, // aktif tak diisi → default true di fixture di bawah
        { ...periodeOktober, aktif: false },
      ],
    });
    const useCase = new SaranPromosi(
      query,
      hitungSkenarioStub({ [budi.id]: { tahun: 2026, bulan: 8 } }),
      currentYear,
      clock
    );
    const result = await useCase.execute();
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.value.length, 1);
    // Juli (bulan 7) sudah lewat dari Agustus (bulan 8) — hanya Oktober yang
    // secara ordinal cocok, tapi dia aktif:false → diabaikan → null.
    assert.equal(result.value[0].periodeUsulanKp, null);
  });
});
