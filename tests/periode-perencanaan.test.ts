/**
 * Unit test: PeriodePerencanaan use cases.
 *
 * - EnsurePeriodePerencanaanAktifDanBerikutnya: bootstrap dari kosong sesuai
 *   clock, idempoten dipanggil berulang, rollover semester 2 tahun N →
 *   semester 1 tahun N+1.
 * - FinalisasiPeriodePerencanaan: tolak double-finalize (idempotency guard,
 *   pola sama seperti RealisasiRencanaPenugasan), tolak finalize periode
 *   bukan-aktif (mencegah skip/out-of-order), sukses memicu
 *   ensure-use-case supaya invariant aktif+berikutnya langsung terjaga lagi.
 */

import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import { EnsurePeriodePerencanaanAktifDanBerikutnya } from "../src/core/use-cases/periode-perencanaan/EnsurePeriodePerencanaanAktifDanBerikutnya";
import { FinalisasiPeriodePerencanaan } from "../src/core/use-cases/periode-perencanaan/FinalisasiPeriodePerencanaan";
import type {
  CreatePeriodePerencanaanDTO,
  IPeriodePerencanaanRepository,
} from "../src/core/repositories/IPeriodePerencanaanRepository";
import { PeriodePerencanaan } from "../src/core/entities/PeriodePerencanaan";

function periodeEntity(overrides: Partial<Parameters<typeof PeriodePerencanaan.reconstitute>[0]>) {
  return PeriodePerencanaan.reconstitute({
    id: overrides.id ?? "periode-1",
    tahun: 2026,
    semester: 1,
    tanggalMulai: new Date(Date.UTC(2026, 0, 1)),
    tanggalSelesai: new Date(Date.UTC(2026, 5, 30)),
    finalisasiPada: null,
    finalisasiOlehId: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  });
}

/** Repo in-memory sederhana: cukup untuk menguji logika use case, bukan Prisma. */
function inMemoryPeriodeRepo(seed: PeriodePerencanaan[] = []): IPeriodePerencanaanRepository & {
  rows: PeriodePerencanaan[];
} {
  const rows = [...seed];
  let counter = 0;
  return {
    rows,
    async findById(id) {
      return rows.find((p) => p.id === id) ?? null;
    },
    async findActive() {
      return (
        rows
          .filter((p) => p.finalisasiPada === null)
          .sort((a, b) => a.urutan - b.urutan)[0] ?? null
      );
    },
    async findByTahunSemester(tahun, semester) {
      return rows.find((p) => p.tahun === tahun && p.semester === semester) ?? null;
    },
    async create(dto: CreatePeriodePerencanaanDTO) {
      counter += 1;
      const created = PeriodePerencanaan.reconstitute({
        id: dto.id,
        tahun: dto.tahun,
        semester: dto.semester,
        tanggalMulai: dto.tanggalMulai,
        tanggalSelesai: dto.tanggalSelesai,
        finalisasiPada: null,
        finalisasiOlehId: null,
        createdAt: new Date(2026, 0, counter),
        updatedAt: new Date(2026, 0, counter),
      });
      rows.push(created);
      return created;
    },
    async finalisasi(id, olehId, pada) {
      const idx = rows.findIndex((p) => p.id === id);
      const updated = periodeEntity({ ...rows[idx].toJSON(), finalisasiPada: pada, finalisasiOlehId: olehId });
      rows[idx] = updated;
      return updated;
    },
    async list() {
      return [...rows].sort((a, b) => a.urutan - b.urutan);
    },
  };
}

describe("EnsurePeriodePerencanaanAktifDanBerikutnya", () => {
  it("bootstrap dari tabel kosong: semester 1 kalau clock di paruh pertama tahun", async () => {
    const repo = inMemoryPeriodeRepo();
    const useCase = new EnsurePeriodePerencanaanAktifDanBerikutnya(
      repo,
      () => new Date(Date.UTC(2026, 2, 15)) // Maret
    );
    const result = await useCase.execute();
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.value.active.tahun, 2026);
    assert.equal(result.value.active.semester, 1);
    assert.equal(result.value.next.tahun, 2026);
    assert.equal(result.value.next.semester, 2);
    assert.equal(repo.rows.length, 2);
  });

  it("bootstrap dari tabel kosong: semester 2 kalau clock di paruh kedua tahun", async () => {
    const repo = inMemoryPeriodeRepo();
    const useCase = new EnsurePeriodePerencanaanAktifDanBerikutnya(
      repo,
      () => new Date(Date.UTC(2026, 8, 15)) // September
    );
    const result = await useCase.execute();
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.value.active.semester, 2);
    assert.equal(result.value.next.tahun, 2027);
    assert.equal(result.value.next.semester, 1);
  });

  it("idempoten: dipanggil berulang tidak membuat duplikat", async () => {
    const repo = inMemoryPeriodeRepo();
    const useCase = new EnsurePeriodePerencanaanAktifDanBerikutnya(repo, () => new Date(Date.UTC(2026, 2, 15)));
    await useCase.execute();
    await useCase.execute();
    await useCase.execute();
    assert.equal(repo.rows.length, 2);
  });

  it("periode aktif sudah ada: hanya memastikan periode berikutnya ada", async () => {
    const aktif = periodeEntity({ id: "p-aktif", tahun: 2026, semester: 1 });
    const repo = inMemoryPeriodeRepo([aktif]);
    const useCase = new EnsurePeriodePerencanaanAktifDanBerikutnya(repo, () => new Date(Date.UTC(2026, 2, 15)));
    const result = await useCase.execute();
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.value.active.id, "p-aktif");
    assert.equal(result.value.next.tahun, 2026);
    assert.equal(result.value.next.semester, 2);
    assert.equal(repo.rows.length, 2);
  });

  it("rollover semester 2 tahun N → semester 1 tahun N+1", async () => {
    const aktif = periodeEntity({ id: "p-s2", tahun: 2026, semester: 2 });
    const repo = inMemoryPeriodeRepo([aktif]);
    const useCase = new EnsurePeriodePerencanaanAktifDanBerikutnya(repo, () => new Date(Date.UTC(2026, 8, 1)));
    const result = await useCase.execute();
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.value.next.tahun, 2027);
    assert.equal(result.value.next.semester, 1);
  });
});

describe("FinalisasiPeriodePerencanaan", () => {
  it("tolak: periode tidak ditemukan", async () => {
    const repo = inMemoryPeriodeRepo();
    const ensure = new EnsurePeriodePerencanaanAktifDanBerikutnya(repo);
    const useCase = new FinalisasiPeriodePerencanaan(repo, ensure);
    const result = await useCase.execute({ periodeId: "tak-ada", olehId: "user-1" });
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.error.code, "NOT_FOUND");
  });

  it("tolak: sudah difinalisasi (idempotency guard)", async () => {
    const sudahFinal = periodeEntity({ id: "p-1", finalisasiPada: new Date() });
    const repo = inMemoryPeriodeRepo([sudahFinal]);
    const ensure = new EnsurePeriodePerencanaanAktifDanBerikutnya(repo);
    const useCase = new FinalisasiPeriodePerencanaan(repo, ensure);
    const result = await useCase.execute({ periodeId: "p-1", olehId: "user-1" });
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.error.code, "CONFLICT");
  });

  it("tolak: bukan periode aktif saat ini (skip/out-of-order)", async () => {
    const aktif = periodeEntity({ id: "p-aktif", tahun: 2026, semester: 1 });
    const berikutnya = periodeEntity({ id: "p-berikutnya", tahun: 2026, semester: 2 });
    const repo = inMemoryPeriodeRepo([aktif, berikutnya]);
    const ensure = new EnsurePeriodePerencanaanAktifDanBerikutnya(repo);
    const useCase = new FinalisasiPeriodePerencanaan(repo, ensure);
    const result = await useCase.execute({ periodeId: "p-berikutnya", olehId: "user-1" });
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.error.code, "CONFLICT");
  });

  it("sukses: mengunci periode aktif dan memastikan periode berikutnya tetap ada", async () => {
    const aktif = periodeEntity({ id: "p-aktif", tahun: 2026, semester: 1 });
    const repo = inMemoryPeriodeRepo([aktif]);
    const ensure = new EnsurePeriodePerencanaanAktifDanBerikutnya(repo, () => new Date(Date.UTC(2026, 2, 1)));
    const useCase = new FinalisasiPeriodePerencanaan(repo, ensure, () => new Date(Date.UTC(2026, 5, 30)));
    const result = await useCase.execute({ periodeId: "p-aktif", olehId: "user-1" });
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.notEqual(result.value.finalisasiPada, null);
    assert.equal(result.value.finalisasiOlehId, "user-1");

    // Invariant aktif+berikutnya terjaga: periode 2026-S2 sudah otomatis ada.
    const berikutnya = await repo.findByTahunSemester(2026, 2);
    assert.ok(berikutnya, "periode berikutnya harus otomatis dibuat setelah finalisasi");
  });
});
