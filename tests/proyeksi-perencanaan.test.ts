import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import { ProyeksiPerencanaan } from "../src/core/use-cases/abk/ProyeksiPerencanaan";
import type {
  IPetaJabatanRepository,
  PetaJabatanSnapshot,
} from "../src/core/repositories/IPetaJabatanRepository";
import type {
  IRencanaPenugasanRepository,
  RencanaPenugasanFilter,
} from "../src/core/repositories/IRencanaPenugasanRepository";
import type { IPeriodePerencanaanRepository } from "../src/core/repositories/IPeriodePerencanaanRepository";
import { RencanaPenugasan } from "../src/core/entities/RencanaPenugasan";
import { PeriodePerencanaan } from "../src/core/entities/PeriodePerencanaan";
import {
  JenisJabatan,
  JenisRencana,
  StatusKepegawaian,
  StatusPengisian,
} from "../src/generated/prisma/enums";
import { unwrap } from "../src/interface-adapters/http/unwrap";

const satkerA = {
  id: "satker-a",
  kode: "6500",
  nama: "BPS Provinsi",
  kepalaId: null,
  jabatanKepalaId: null,
  kepala: null,
};
const satkerB = {
  id: "satker-b",
  kode: "6571",
  nama: "BPS Kota Tarakan",
  kepalaId: null,
  jabatanKepalaId: null,
  kepala: null,
};

interface FormasiSpec {
  id: string;
  satkerId: string;
  namaJabatan: string;
  jenjangJabatan: string | null;
  jenjangJabatanId?: string | null;
  kebutuhanByYear: Record<number, number | undefined>; // undefined = tidak ada baris
}

interface PegawaiSpec {
  id: string;
  unitKerjaId: string;
  namaLengkap: string;
  nip: string;
  jabatan: string;
  tanggalLahir: Date | null;
  jenjangJabatan: string | null;
  penugasanFormasiId: string | null;
}

function buildRepository(
  formasiSpecs: FormasiSpec[],
  pegawaiSpecs: PegawaiSpec[],
  tahunTersedia: number[]
): IPetaJabatanRepository {
  return {
    async findTahunTersedia() {
      return tahunTersedia;
    },
    async loadSnapshot(tahun: number): Promise<PetaJabatanSnapshot> {
      const baseline = await this.loadBaseline();
      const kebutuhan = await this.loadKebutuhanForYear(tahun);
      return {
        satker: baseline.satker,
        jenjang: baseline.jenjang,
        jabatan: baseline.jabatan,
        formasi: baseline.formasi.map((f) => ({
          ...f,
          kebutuhan: kebutuhan.byFormasiId.get(f.id)?.kebutuhan ?? 0,
          adaKebutuhanTahunIni: kebutuhan.byFormasiId.has(f.id),
        })),
        pegawai: baseline.pegawai,
        conflicts: baseline.conflicts,
      };
    },
    async loadBaseline() {
      return {
        satker: [satkerA, satkerB],
        jenjang: [],
        jabatan: [],
        formasi: formasiSpecs.map((f) => ({
          id: f.id,
          satkerId: f.satkerId,
          jabatanId: `jabatan-${f.id}`,
          namaJabatan: f.namaJabatan,
          jenisJabatan: JenisJabatan.FUNGSIONAL,
          jenjangJabatanId: f.jenjangJabatanId ?? null,
          jenjangJabatan: f.jenjangJabatan,
          penugasan: pegawaiSpecs
            .filter((p) => p.penugasanFormasiId === f.id)
            .map((p) => ({
              id: `pen-${p.id}`,
              pegawaiId: p.id,
              statusPengisian: StatusPengisian.DEFINITIF,
              tglMulai: new Date("2020-01-01T00:00:00.000Z"),
              tglSelesai: null,
            })),
        })),
        pegawai: pegawaiSpecs.map((p) => ({
          id: p.id,
          unitKerjaId: p.unitKerjaId,
          namaLengkap: p.namaLengkap,
          nip: p.nip,
          jabatan: p.jabatan,
          jabatanId: null,
          statusKepegawaian: StatusKepegawaian.PNS,
          tanggalLahir: p.tanggalLahir,
          jenisJabatan: JenisJabatan.FUNGSIONAL,
          jenjangJabatan: p.jenjangJabatan,
        })),
        conflicts: [],
      };
    },
    async loadKebutuhanForYear(tahun: number) {
      return {
        byFormasiId: new Map(
          formasiSpecs
            .filter((f) => f.kebutuhanByYear[tahun] !== undefined)
            .map((f) => [
              f.id,
              {
                kebutuhan: f.kebutuhanByYear[tahun] ?? 0,
                adaKebutuhanTahunIni: true,
              },
            ])
        ),
      };
    },
  };
}

function rencanaEntity(
  overrides: Partial<Parameters<typeof RencanaPenugasan.reconstitute>[0]> & { id: string }
) {
  return RencanaPenugasan.reconstitute({
    tahun: 2027,
    jenis: JenisRencana.PROMOSI,
    pegawaiId: null,
    formasiJabatanId: null,
    periodeId: null,
    tanggalEfektif: null,
    jumlah: 1,
    catatan: null,
    createdById: null,
    realisasiPada: null,
    realisasiPenugasanId: null,
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
    updatedAt: new Date("2026-01-01T00:00:00.000Z"),
    deletedAt: null,
    ...overrides,
  });
}

function buildRencanaRepo(rows: RencanaPenugasan[]): IRencanaPenugasanRepository {
  return {
    async findById() {
      return null;
    },
    async findAll(filter: RencanaPenugasanFilter) {
      void filter;
      return { data: rows, total: rows.length };
    },
    async findPegawaiSummary() {
      return null;
    },
    async findFormasiSummary() {
      return null;
    },
    async create() {
      throw new Error("not used");
    },
    async update() {
      throw new Error("not used");
    },
    async delete() {},
    async realisasi() {
      throw new Error("not used");
    },
  };
}

function emptyPeriodeRepo(): IPeriodePerencanaanRepository {
  return {
    async findById() {
      return null;
    },
    async findActive() {
      return null;
    },
    async findByTahunSemester() {
      return null;
    },
    async create() {
      throw new Error("not used");
    },
    async finalisasi() {
      throw new Error("not used");
    },
    async list() {
      return [];
    },
  };
}

function periodeRepoWith(periode: PeriodePerencanaan[]): IPeriodePerencanaanRepository {
  return {
    ...emptyPeriodeRepo(),
    async list() {
      return periode;
    },
  };
}

function periodeEntity(overrides: Partial<Parameters<typeof PeriodePerencanaan.reconstitute>[0]>) {
  return PeriodePerencanaan.reconstitute({
    id: "periode-x",
    tahun: 2027,
    semester: 1,
    tanggalMulai: new Date(Date.UTC(2027, 0, 1)),
    tanggalSelesai: new Date(Date.UTC(2027, 5, 30)),
    finalisasiPada: null,
    finalisasiOlehId: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  });
}

describe("ProyeksiPerencanaan", () => {
  it("tahunKolom dibatasi mulai tahun berjalan (findTahunTersedia dipotong dari bawah)", async () => {
    const repo = buildRepository(
      [{ id: "f1", satkerId: satkerA.id, namaJabatan: "Statistisi Ahli Muda", jenjangJabatan: "Ahli Muda", kebutuhanByYear: { 2025: 1, 2026: 1, 2027: 1 } }],
      [],
      [2024, 2025, 2026, 2027]
    );
    const result = unwrap(
      await new ProyeksiPerencanaan(repo, buildRencanaRepo([]), emptyPeriodeRepo(), () => 2026, () => new Date("2026-06-01")).execute()
    );
    assert.deepEqual(result.tahunKolom, [2026, 2027]);
  });

  it("tanpa rencana: proyeksiTerisi sama dengan existing aktual per tahun", async () => {
    const repo = buildRepository(
      [{ id: "f1", satkerId: satkerA.id, namaJabatan: "Statistisi Ahli Muda", jenjangJabatan: "Ahli Muda", kebutuhanByYear: { 2026: 2, 2027: 2 } }],
      [
        {
          id: "p1",
          unitKerjaId: satkerA.id,
          namaLengkap: "Ayu",
          nip: "111",
          jabatan: "Statistisi Ahli Muda",
          tanggalLahir: new Date("1990-01-01"),
          jenjangJabatan: "Ahli Muda",
          penugasanFormasiId: "f1",
        },
      ],
      [2026, 2027]
    );
    const result = unwrap(
      await new ProyeksiPerencanaan(repo, buildRencanaRepo([]), emptyPeriodeRepo(), () => 2026, () => new Date("2026-06-01")).execute()
    );
    const formasi = result.satker[0].formasi.find((f) => f.id === "f1");
    assert.equal(formasi?.perTahun[2026]?.proyeksiTerisi, 1);
    assert.equal(formasi?.perTahun[2027]?.proyeksiTerisi, 1);
    assert.equal(result.rencanaDiabaikan.length, 0);
  });

  it("tahun tanpa baris kebutuhan menghasilkan sel null (untuk ditampilkan '—')", async () => {
    const repo = buildRepository(
      [{ id: "f1", satkerId: satkerA.id, namaJabatan: "Statistisi Ahli Muda", jenjangJabatan: "Ahli Muda", kebutuhanByYear: { 2026: 2 } }], // 2027 tidak ada baris
      [],
      [2026, 2027]
    );
    const result = unwrap(
      await new ProyeksiPerencanaan(repo, buildRencanaRepo([]), emptyPeriodeRepo(), () => 2026, () => new Date("2026-06-01")).execute()
    );
    const formasi = result.satker[0].formasi.find((f) => f.id === "f1");
    assert.notEqual(formasi?.perTahun[2026], null);
    assert.equal(formasi?.perTahun[2027], null);
  });

  it("pegawai yang pensiun (BUP) sebelum 31 Des tahun target dikeluarkan dari himpunan tahun itu", async () => {
    // Lahir 1968-03-15, jenjang biasa → BUP 58 → pensiun 2026-03-15.
    // Proyeksi 2026 (31 Des 2026): sudah pensiun, dikeluarkan.
    // Proyeksi tahun berjalan (2025, pakai "hari ini" 15 Jan 2025): belum pensiun.
    const repo = buildRepository(
      [{ id: "f1", satkerId: satkerA.id, namaJabatan: "Pelaksana", jenjangJabatan: null, kebutuhanByYear: { 2025: 1, 2026: 1 } }],
      [
        {
          id: "p1",
          unitKerjaId: satkerA.id,
          namaLengkap: "Budi",
          nip: "222",
          jabatan: "Pelaksana",
          tanggalLahir: new Date("1968-03-15T00:00:00.000Z"),
          jenjangJabatan: null,
          penugasanFormasiId: "f1",
        },
      ],
      [2025, 2026]
    );
    const result = unwrap(
      await new ProyeksiPerencanaan(repo, buildRencanaRepo([]), emptyPeriodeRepo(), () => 2025, () => new Date("2025-01-15")).execute()
    );
    const formasi = result.satker[0].formasi.find((f) => f.id === "f1");
    assert.equal(formasi?.perTahun[2025]?.proyeksiTerisi, 1);
    assert.equal(formasi?.perTahun[2026]?.proyeksiTerisi, 0);
  });

  it("rencana mutasi lintas satker terlihat di satker tujuan dan mengosongkan satker asal", async () => {
    const repo = buildRepository(
      [
        { id: "f1", satkerId: satkerA.id, namaJabatan: "Statistisi Ahli Muda", jenjangJabatan: "Ahli Muda", kebutuhanByYear: { 2026: 1, 2027: 1 } },
        { id: "f2", satkerId: satkerB.id, namaJabatan: "Statistisi Ahli Muda", jenjangJabatan: "Ahli Muda", kebutuhanByYear: { 2026: 1, 2027: 1 } },
      ],
      [
        {
          id: "p1",
          unitKerjaId: satkerA.id,
          namaLengkap: "Citra",
          nip: "333",
          jabatan: "Statistisi Ahli Muda",
          tanggalLahir: new Date("1990-01-01"),
          jenjangJabatan: "Ahli Muda",
          penugasanFormasiId: "f1",
        },
      ],
      [2026, 2027]
    );
    const rencanaRepo = buildRencanaRepo([
      rencanaEntity({ id: "r1", tahun: 2027, pegawaiId: "p1", formasiJabatanId: "f2" }),
    ]);

    const hasilA = unwrap(
      await new ProyeksiPerencanaan(repo, rencanaRepo, emptyPeriodeRepo(), () => 2026, () => new Date("2026-06-01")).execute({
        satkerId: satkerA.id,
      })
    );
    const formasiA2027 = hasilA.satker[0].formasi.find((f) => f.id === "f1")?.perTahun[2027];
    assert.equal(formasiA2027?.proyeksiTerisi, 0);

    const hasilB = unwrap(
      await new ProyeksiPerencanaan(repo, rencanaRepo, emptyPeriodeRepo(), () => 2026, () => new Date("2026-06-01")).execute({
        satkerId: satkerB.id,
      })
    );
    const formasiB2027 = hasilB.satker[0].formasi.find((f) => f.id === "f2")?.perTahun[2027];
    assert.equal(formasiB2027?.proyeksiTerisi, 1);
    assert.equal(formasiB2027?.detail.orang[0]?.pegawaiId, "p1");
    assert.equal(formasiB2027?.detail.orang[0]?.asal, "rencana");
  });

  it("rencana yang sudah realisasiPada (bukan null) tidak di-overlay lagi — sudah tercermin di snapshot aktual", async () => {
    const repo = buildRepository(
      [
        { id: "f1", satkerId: satkerA.id, namaJabatan: "Statistisi Ahli Muda", jenjangJabatan: "Ahli Muda", kebutuhanByYear: { 2026: 1, 2027: 1 } },
        { id: "f2", satkerId: satkerB.id, namaJabatan: "Statistisi Ahli Muda", jenjangJabatan: "Ahli Muda", kebutuhanByYear: { 2026: 1, 2027: 1 } },
      ],
      [
        {
          id: "p1",
          unitKerjaId: satkerA.id,
          namaLengkap: "Citra",
          nip: "333",
          jabatan: "Statistisi Ahli Muda",
          tanggalLahir: new Date("1990-01-01"),
          jenjangJabatan: "Ahli Muda",
          penugasanFormasiId: "f1",
        },
      ],
      [2026, 2027]
    );
    // Rencana sudah direalisasikan (realisasiPada terisi) — kalau overlay
    // tetap menerapkannya, pegawai p1 akan terhitung dobel: sekali dari
    // snapshot aktual (masih di f1 karena repo fixture ini statis), sekali
    // lagi dari overlay yang memindahkannya ke f2.
    const rencanaRepo = buildRencanaRepo([
      rencanaEntity({
        id: "r1",
        tahun: 2027,
        pegawaiId: "p1",
        formasiJabatanId: "f2",
        realisasiPada: new Date("2027-01-15"),
      }),
    ]);

    const hasilA = unwrap(
      await new ProyeksiPerencanaan(repo, rencanaRepo, emptyPeriodeRepo(), () => 2026, () => new Date("2026-06-01")).execute({
        satkerId: satkerA.id,
      })
    );
    const formasiA2027 = hasilA.satker[0].formasi.find((f) => f.id === "f1")?.perTahun[2027];
    assert.equal(formasiA2027?.proyeksiTerisi, 1, "p1 tetap di f1 — overlay tidak menerapkan rencana terealisasi");

    const hasilB = unwrap(
      await new ProyeksiPerencanaan(repo, rencanaRepo, emptyPeriodeRepo(), () => 2026, () => new Date("2026-06-01")).execute({
        satkerId: satkerB.id,
      })
    );
    const formasiB2027 = hasilB.satker[0].formasi.find((f) => f.id === "f2")?.perTahun[2027];
    assert.equal(formasiB2027?.proyeksiTerisi, 0);
    assert.deepEqual(hasilB.rencanaDiabaikan, []);
  });

  it("rencana ke formasi terhapus/tidak ada dilaporkan di rencanaDiabaikan", async () => {
    const repo = buildRepository(
      [{ id: "f1", satkerId: satkerA.id, namaJabatan: "Statistisi Ahli Muda", jenjangJabatan: "Ahli Muda", kebutuhanByYear: { 2026: 1, 2027: 1 } }],
      [
        {
          id: "p1",
          unitKerjaId: satkerA.id,
          namaLengkap: "Dedi",
          nip: "444",
          jabatan: "Statistisi Ahli Muda",
          tanggalLahir: new Date("1990-01-01"),
          jenjangJabatan: "Ahli Muda",
          penugasanFormasiId: "f1",
        },
      ],
      [2026, 2027]
    );
    const rencanaRepo = buildRencanaRepo([
      rencanaEntity({ id: "r1", tahun: 2027, pegawaiId: "p1", formasiJabatanId: "formasi-terhapus" }),
    ]);
    const result = unwrap(
      await new ProyeksiPerencanaan(repo, rencanaRepo, emptyPeriodeRepo(), () => 2026, () => new Date("2026-06-01")).execute()
    );
    assert.deepEqual(result.rencanaDiabaikan, [
      {
        rencanaId: "r1",
        alasan: "formasi_tidak_ditemukan",
        jenis: JenisRencana.PROMOSI,
        tahun: 2027,
        pegawaiNama: "Dedi",
        jabatanNama: null,
      },
    ]);
  });

  it("tie-break periode-aware: rencana periode LEBIH BARU menang meski createdAt lebih awal", async () => {
    // rS1 (periode 2027-S1) dibuat BELAKANGAN (createdAt lebih baru) tapi
    // periodenya lebih awal; rS2 (periode 2027-S2) dibuat DULUAN (createdAt
    // lebih lama) tapi periodenya lebih baru. Urutan per-tahun-mentah
    // (createdAt saja) akan salah menempatkan rS1 sebagai pemenang — urutan
    // periode-aware harus menempatkan rS2 sebagai pemenang.
    const repo = buildRepository(
      [
        { id: "f1", satkerId: satkerA.id, namaJabatan: "Statistisi Ahli Muda", jenjangJabatan: "Ahli Muda", kebutuhanByYear: { 2026: 1, 2027: 1 } },
        { id: "f2", satkerId: satkerB.id, namaJabatan: "Statistisi Ahli Muda", jenjangJabatan: "Ahli Muda", kebutuhanByYear: { 2026: 1, 2027: 1 } },
      ],
      [
        {
          id: "p1",
          unitKerjaId: satkerA.id,
          namaLengkap: "Eka",
          nip: "555",
          jabatan: "Statistisi Ahli Muda",
          tanggalLahir: new Date("1990-01-01"),
          jenjangJabatan: "Ahli Muda",
          penugasanFormasiId: "f1",
        },
      ],
      [2026, 2027]
    );
    const periodeS1 = periodeEntity({ id: "periode-s1", tahun: 2027, semester: 1 });
    const periodeS2 = periodeEntity({ id: "periode-s2", tahun: 2027, semester: 2 });
    const rencanaRepo = buildRencanaRepo([
      rencanaEntity({
        id: "r-s1",
        tahun: 2027,
        periodeId: periodeS1.id,
        pegawaiId: "p1",
        formasiJabatanId: "f2",
        createdAt: new Date("2026-06-01T00:00:00.000Z"),
      }),
      rencanaEntity({
        id: "r-s2",
        tahun: 2027,
        periodeId: periodeS2.id,
        pegawaiId: "p1",
        formasiJabatanId: "f1",
        createdAt: new Date("2026-01-01T00:00:00.000Z"),
      }),
    ]);

    const hasil = unwrap(
      await new ProyeksiPerencanaan(
        repo,
        rencanaRepo,
        periodeRepoWith([periodeS1, periodeS2]),
        () => 2026,
        () => new Date("2026-06-01")
      ).execute({ satkerId: satkerA.id })
    );
    const formasiA2027 = hasil.satker[0].formasi.find((f) => f.id === "f1")?.perTahun[2027];
    assert.equal(
      formasiA2027?.proyeksiTerisi,
      1,
      "rencana periode 2027-S2 (lebih baru) harus menang atas 2027-S1 meski createdAt-nya lebih lama"
    );
  });

  it("sel dari rencana ber-periode membawa periodeId-nya di ProyeksiOrangSel (untuk tautan balik ke halaman periode)", async () => {
    const repo = buildRepository(
      [
        { id: "f1", satkerId: satkerA.id, namaJabatan: "Statistisi Ahli Muda", jenjangJabatan: "Ahli Muda", kebutuhanByYear: { 2026: 1, 2027: 1 } },
        { id: "f2", satkerId: satkerB.id, namaJabatan: "Statistisi Ahli Muda", jenjangJabatan: "Ahli Muda", kebutuhanByYear: { 2026: 1, 2027: 1 } },
      ],
      [
        {
          id: "p1",
          unitKerjaId: satkerA.id,
          namaLengkap: "Citra",
          nip: "333",
          jabatan: "Statistisi Ahli Muda",
          tanggalLahir: new Date("1990-01-01"),
          jenjangJabatan: "Ahli Muda",
          penugasanFormasiId: "f1",
        },
      ],
      [2026, 2027]
    );
    const periodeS1 = periodeEntity({ id: "periode-s1", tahun: 2027, semester: 1 });
    const rencanaRepo = buildRencanaRepo([
      rencanaEntity({
        id: "r1",
        tahun: 2027,
        periodeId: periodeS1.id,
        pegawaiId: "p1",
        formasiJabatanId: "f2",
      }),
    ]);

    const hasil = unwrap(
      await new ProyeksiPerencanaan(
        repo,
        rencanaRepo,
        periodeRepoWith([periodeS1]),
        () => 2026,
        () => new Date("2026-06-01")
      ).execute({ satkerId: satkerB.id })
    );
    const formasiB2027 = hasil.satker[0].formasi.find((f) => f.id === "f2")?.perTahun[2027];
    assert.equal(formasiB2027?.detail.orang[0]?.pegawaiId, "p1");
    assert.equal(formasiB2027?.detail.orang[0]?.periodeId, periodeS1.id);
  });

  it("rencana legacy tanpa periodeId (periodeId: null) tetap null di ProyeksiOrangSel, tidak memutus render", async () => {
    const repo = buildRepository(
      [
        { id: "f1", satkerId: satkerA.id, namaJabatan: "Statistisi Ahli Muda", jenjangJabatan: "Ahli Muda", kebutuhanByYear: { 2026: 1, 2027: 1 } },
        { id: "f2", satkerId: satkerB.id, namaJabatan: "Statistisi Ahli Muda", jenjangJabatan: "Ahli Muda", kebutuhanByYear: { 2026: 1, 2027: 1 } },
      ],
      [
        {
          id: "p1",
          unitKerjaId: satkerA.id,
          namaLengkap: "Citra",
          nip: "333",
          jabatan: "Statistisi Ahli Muda",
          tanggalLahir: new Date("1990-01-01"),
          jenjangJabatan: "Ahli Muda",
          penugasanFormasiId: "f1",
        },
      ],
      [2026, 2027]
    );
    // rencanaEntity() default periodeId: null — baris legacy pra-periode.
    const rencanaRepo = buildRencanaRepo([
      rencanaEntity({ id: "r1", tahun: 2027, pegawaiId: "p1", formasiJabatanId: "f2" }),
    ]);

    const hasil = unwrap(
      await new ProyeksiPerencanaan(repo, rencanaRepo, emptyPeriodeRepo(), () => 2026, () => new Date("2026-06-01")).execute({
        satkerId: satkerB.id,
      })
    );
    const formasiB2027 = hasil.satker[0].formasi.find((f) => f.id === "f2")?.perTahun[2027];
    assert.equal(formasiB2027?.detail.orang[0]?.pegawaiId, "p1");
    assert.equal(formasiB2027?.detail.orang[0]?.periodeId, null);
  });

  it("scope KEPALA kosong ([]) menghasilkan hasil kosong eksplisit tanpa memanggil repository", async () => {
    let loadSnapshotCalled = false;
    const repo: IPetaJabatanRepository = {
      async findTahunTersedia() {
        return [2026];
      },
      async loadSnapshot() {
        loadSnapshotCalled = true;
        return { satker: [], jenjang: [], jabatan: [], formasi: [], pegawai: [], conflicts: [] };
      },
      async loadBaseline() {
        loadSnapshotCalled = true;
        return { satker: [], jenjang: [], jabatan: [], formasi: [], pegawai: [], conflicts: [] };
      },
      async loadKebutuhanForYear() {
        return { byFormasiId: new Map() };
      },
    };
    const result = unwrap(
      await new ProyeksiPerencanaan(repo, buildRencanaRepo([]), emptyPeriodeRepo(), () => 2026, () => new Date("2026-06-01")).execute({
        satkerIds: [],
      })
    );
    assert.deepEqual(result, {
      tahunBerjalan: 2026,
      tahunKolom: [],
      satkerOptions: [],
      satkerAktif: null,
      satker: [],
      rencanaDiabaikan: [],
    });
    assert.equal(loadSnapshotCalled, false);
  });
});
