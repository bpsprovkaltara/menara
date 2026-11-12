/**
 * Unit test: use case CRUD definisi TimKerja org-wide (Task 5) plus
 * carry-over fungsi tim.
 *
 * Invariant:
 * - create wajib nama, cakupan ≥1, slot ≥1; fungsiTimId opsional;
 * - update tidak menulis fungsiTimId; cabut slot terpakai → ConflictError;
 * - delete ditolak selama ada anggota aktif;
 * - list meneruskan jenisSatker / unitKerjaId / unitKerjaIds ke findAll
 *   (scope [] dan jenisSet kosong = daftar kosong, bukan tak terbatas);
 * - GetTimKerja object-scope: [] atau cakupan tidak irisan → NotFoundError;
 *   anggota disaring ke subtree scope; anomali tanpa LUAR_SATKER.
 */

import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import { ListTimKerja } from "../src/core/use-cases/tim-kerja/ListTimKerja";
import { GetTimKerja } from "../src/core/use-cases/tim-kerja/GetTimKerja";
import { CreateTimKerja } from "../src/core/use-cases/tim-kerja/CreateTimKerja";
import { UpdateTimKerja } from "../src/core/use-cases/tim-kerja/UpdateTimKerja";
import { DeleteTimKerja } from "../src/core/use-cases/tim-kerja/DeleteTimKerja";
import { TambahkanAnggotaTim } from "../src/core/use-cases/tim-kerja/TambahkanAnggotaTim";
import type { UpdateTimKerjaInput } from "../src/core/use-cases/tim-kerja/UpdateTimKerja";
import { CreateFungsiTim } from "../src/core/use-cases/tim-kerja/CreateFungsiTim";
import { UpdateFungsiTim } from "../src/core/use-cases/tim-kerja/UpdateFungsiTim";
import { DeleteFungsiTim } from "../src/core/use-cases/tim-kerja/DeleteFungsiTim";
import type { ITimKerjaRepository } from "../src/core/repositories/ITimKerjaRepository";
import type { IFungsiTimRepository } from "../src/core/repositories/IFungsiTimRepository";
import type { IJabatanPenugasanRepository } from "../src/core/repositories/IJabatanPenugasanRepository";
import type { IKeanggotaanTimRepository } from "../src/core/repositories/IKeanggotaanTimRepository";
import type { IKeanggotaanTimStore } from "../src/core/repositories/IKeanggotaanTimStore";
import type { IPegawaiRepository } from "../src/core/repositories/IPegawaiRepository";
import { TimKerja } from "../src/core/entities/TimKerja";
import { FungsiTim } from "../src/core/entities/FungsiTim";
import { JabatanPenugasan } from "../src/core/entities/JabatanPenugasan";
import { UnitKerja } from "../src/core/entities/UnitKerja";
import { Pegawai } from "../src/core/entities/Pegawai";
import { KeanggotaanTim } from "../src/core/entities/KeanggotaanTim";
import {
  ConflictError,
  NotFoundError,
  ValidationError,
} from "../src/core/errors/domain-error";
import { StatusPegawai, type JenisSatker } from "../src/generated/prisma/client";
import {
  jenisSatkerDariUnitIds,
  naikkanKeSatker,
} from "../src/shared/lib/satker-tim";
import { PrismaKeanggotaanTimRepository } from "../src/infrastructure/database/repositories/PrismaKeanggotaanTimRepository";
import type { PrismaClient } from "../src/generated/prisma/client";

const NOW = new Date("2026-08-24T00:00:00.000Z");

function timEntity(overrides: Partial<Parameters<typeof TimKerja.reconstitute>[0]> = {}) {
  return TimKerja.reconstitute({
    id: "tim-1",
    fungsiTimId: "fungsi-statistik",
    nama: "Tim Statistik",
    deskripsi: null,
    kodeEksternal: null,
    jabatanKetuaId: null,
    berlakuPadaJenisSatker: ["PROVINSI"],
    jabatanPenugasanIds: ["jp-ketua", "jp-anggota"],
    tglMulai: null,
    tglSelesai: null,
    createdAt: NOW,
    updatedAt: NOW,
    deletedAt: null,
    ...overrides,
  });
}

function fungsiEntity(overrides: Partial<Parameters<typeof FungsiTim.reconstitute>[0]> = {}) {
  return FungsiTim.reconstitute({
    id: "fungsi-statistik",
    kode: "STAT",
    nama: "Tim Statistik",
    deskripsi: null,
    sortOrder: 100,
    createdAt: NOW,
    updatedAt: NOW,
    deletedAt: null,
    ...overrides,
  });
}

function jabatanEntity(
  overrides: Partial<Parameters<typeof JabatanPenugasan.reconstitute>[0]> = {},
) {
  return JabatanPenugasan.reconstitute({
    id: "jp-ketua",
    kode: "KETUA",
    nama: "Ketua Tim",
    deskripsi: null,
    sortOrder: 100,
    createdAt: NOW,
    updatedAt: NOW,
    deletedAt: null,
    ...overrides,
  });
}

function unitEntity(overrides: Partial<Parameters<typeof UnitKerja.reconstitute>[0]> = {}) {
  return UnitKerja.reconstitute({
    id: "unit-tarakan",
    code: "6500",
    name: "BPS Kabupaten Tarakan",
    level: 1,
    parentId: null,
    kepalaId: null,
    sortOrder: 1,
    kodeBps: "6500",
    kodeOrg: "92000",
    jenisSatker: "KABUPATEN",
    wilayah: null,
    jabatanKepalaId: null,
    createdById: null,
    createdAt: NOW,
    updatedAt: NOW,
    deletedAt: null,
    ...overrides,
  });
}

function pegawaiEntity(overrides: Partial<Parameters<typeof Pegawai.reconstitute>[0]> = {}) {
  return Pegawai.reconstitute({
    id: "pegawai-1",
    kinaraUserId: null,
    unitKerjaId: "unit-tarakan",
    atasanId: null,
    nip: "198001012005011001",
    nipBps: null,
    namaLengkap: "Andi Pegawai",
    email: "andi@example.go.id",
    nomorHp: null,
    username: null,
    jabatan: "Statistisi",
    jabatanPenugasan: null,
    jenisJabatan: "FUNGSIONAL",
    jenjangJabatanId: null,
    golongan: "III/c",
    golonganId: null,
    eselon: null,
    role: "PEGAWAI",
    status: StatusPegawai.AKTIF,
    statusKepegawaian: "PNS",
    tempatLahir: null,
    tanggalLahir: null,
    jenisKelamin: null,
    agama: null,
    alamatAsal: null,
    pendidikanTerakhir: null,
    tglIjazah: null,
    tmtCpns: null,
    tmtGolongan: null,
    tmtJabatan: null,
    tanggalMasuk: new Date("2020-01-01"),
    foto: null,
    createdAt: NOW,
    updatedAt: NOW,
    deletedAt: null,
    ...overrides,
  });
}

function keanggotaanEntity(
  overrides: Partial<Parameters<typeof KeanggotaanTim.reconstitute>[0]> = {},
) {
  return KeanggotaanTim.reconstitute({
    id: "keanggotaan-1",
    timKerjaId: "tim-1",
    unitKerjaId: "unit-tarakan",
    pegawaiId: "pegawai-1",
    jabatanPenugasanId: "jp-anggota",
    sumber: "MANUAL",
    tglMulai: new Date("2026-01-01"),
    tglSelesai: null,
    keterangan: null,
    createdAt: NOW,
    updatedAt: NOW,
    ...overrides,
  });
}

function createInput(
  overrides: Partial<{
    nama: string;
    fungsiTimId: string | null;
    berlakuPadaJenisSatker: JenisSatker[];
    jabatanPenugasanIds: string[];
    deskripsi: string | null;
    tglMulai: Date | null;
    tglSelesai: Date | null;
  }> = {},
) {
  return {
    nama: "Tim Statistik",
    fungsiTimId: "fungsi-statistik" as string | null,
    berlakuPadaJenisSatker: ["PROVINSI"] as JenisSatker[],
    jabatanPenugasanIds: ["jp-ketua", "jp-anggota"],
    ...overrides,
  };
}

function buatFakes() {
  const timStore = new Map<string, TimKerja>();
  const fungsiStore = new Map<string, FungsiTim>();
  const jabatanStore = new Map<string, JabatanPenugasan>();
  const unitStore = new Map<string, UnitKerja>();
  const pegawaiStore = new Map<string, Pegawai>();
  const keanggotaanRows: KeanggotaanTim[] = [];
  let seq = 0;

  const timRepo: ITimKerjaRepository = {
    async findById(id) {
      const tim = timStore.get(id);
      return tim && tim.deletedAt === null ? tim : null;
    },
    async findAll(filter = {}) {
      if (filter.unitKerjaIds !== undefined && filter.unitKerjaIds.length === 0) {
        return { rows: [], total: 0 };
      }

      let rows = [...timStore.values()].filter((t) => t.deletedAt === null);
      const units = [...unitStore.values()]
        .filter((u) => u.deletedAt === null)
        .map((u) => ({
          id: u.id,
          parentId: u.parentId,
          jenisSatker: u.jenisSatker,
        }));

      const cakupan: Array<(t: TimKerja) => boolean> = [];

      if (filter.unitKerjaIds && filter.unitKerjaIds.length > 0) {
        const jenisSet = jenisSatkerDariUnitIds(units, filter.unitKerjaIds);
        if (jenisSet.size === 0) {
          return { rows: [], total: 0 };
        }
        cakupan.push((t) => t.berlakuPadaJenisSatker.some((j) => jenisSet.has(j)));
      }

      if (filter.unitKerjaId) {
        const satker = naikkanKeSatker(units, filter.unitKerjaId);
        if (!satker) {
          return { rows: [], total: 0 };
        }
        cakupan.push((t) => t.berlakuPadaJenisSatker.includes(satker.jenisSatker));
      }

      if (filter.jenisSatker) {
        const jenis = filter.jenisSatker;
        cakupan.push((t) => t.berlakuPadaJenisSatker.includes(jenis));
      }

      if (cakupan.length > 0) {
        rows = rows.filter((t) => cakupan.every((fn) => fn(t)));
      }

      if (filter.fungsiTimId) {
        rows = rows.filter((t) => t.fungsiTimId === filter.fungsiTimId);
      }
      if (filter.search) {
        const q = filter.search.toLowerCase();
        rows = rows.filter((t) => t.nama.toLowerCase().includes(q));
      }
      const total = rows.length;
      if (filter.skip !== undefined || filter.take !== undefined) {
        const skip = filter.skip ?? 0;
        rows = rows.slice(skip, skip + (filter.take ?? total));
      }
      return { rows, total };
    },
    async create(dto) {
      const tim = TimKerja.reconstitute({
        id: `tim-baru-${++seq}`,
        fungsiTimId: dto.fungsiTimId ?? null,
        nama: dto.nama,
        deskripsi: dto.deskripsi ?? null,
        kodeEksternal: null,
        jabatanKetuaId: null,
        berlakuPadaJenisSatker: dto.berlakuPadaJenisSatker,
        jabatanPenugasanIds: dto.jabatanPenugasanIds,
        tglMulai: dto.tglMulai ?? null,
        tglSelesai: dto.tglSelesai ?? null,
        createdAt: NOW,
        updatedAt: NOW,
        deletedAt: null,
      });
      timStore.set(tim.id, tim);
      return tim;
    },
    async update(id, dto) {
      const existing = timStore.get(id);
      if (!existing || existing.deletedAt !== null) {
        throw new Error(`tim ${id} tidak ada`);
      }
      const json = existing.toJSON();
      const next = TimKerja.reconstitute({
        ...json,
        ...dto,
        fungsiTimId: json.fungsiTimId,
        updatedAt: NOW,
      });
      timStore.set(id, next);
      return next;
    },
    async softDelete(id) {
      const existing = timStore.get(id);
      if (!existing) throw new Error(`tim ${id} tidak ada`);
      timStore.set(id, TimKerja.reconstitute({ ...existing.toJSON(), deletedAt: NOW }));
    },
    async countAnggotaAktif(timKerjaId) {
      return keanggotaanRows.filter((k) => k.timKerjaId === timKerjaId && k.aktif).length;
    },
    async countAnggotaAktifPerSlot(timKerjaId, jabatanPenugasanId) {
      return keanggotaanRows.filter(
        (k) =>
          k.timKerjaId === timKerjaId &&
          k.jabatanPenugasanId === jabatanPenugasanId &&
          k.aktif,
      ).length;
    },
  };

  const fungsiRepo: IFungsiTimRepository = {
    async findById(id) {
      return fungsiStore.get(id) ?? null;
    },
    async findByKode(kode) {
      return [...fungsiStore.values()].find((f) => f.kode === kode) ?? null;
    },
    async list() {
      return [...fungsiStore.values()].filter((f) => f.deletedAt === null);
    },
    async create(dto) {
      const fungsi = FungsiTim.reconstitute({
        id: `fungsi-baru-${++seq}`,
        kode: dto.kode,
        nama: dto.nama,
        deskripsi: dto.deskripsi ?? null,
        sortOrder: dto.sortOrder ?? 65535,
        createdAt: NOW,
        updatedAt: NOW,
        deletedAt: null,
      });
      fungsiStore.set(fungsi.id, fungsi);
      return fungsi;
    },
    async update(id, dto) {
      const existing = fungsiStore.get(id);
      if (!existing) throw new Error(`fungsi ${id} tidak ada`);
      const next = FungsiTim.reconstitute({ ...existing.toJSON(), ...dto, updatedAt: NOW });
      fungsiStore.set(id, next);
      return next;
    },
    async softDelete(id) {
      const existing = fungsiStore.get(id);
      if (!existing) throw new Error(`fungsi ${id} tidak ada`);
      fungsiStore.set(id, FungsiTim.reconstitute({ ...existing.toJSON(), deletedAt: NOW }));
    },
    async countTimAktif(fungsiTimId) {
      return [...timStore.values()].filter(
        (t) => t.deletedAt === null && t.fungsiTimId === fungsiTimId,
      ).length;
    },
  };

  const jabatanRepo: IJabatanPenugasanRepository = {
    async findById(id) {
      const row = jabatanStore.get(id);
      return row && row.deletedAt === null ? row : null;
    },
    async findByKode(kode) {
      return (
        [...jabatanStore.values()].find((j) => j.kode === kode && j.deletedAt === null) ??
        null
      );
    },
    async list() {
      return [...jabatanStore.values()].filter((j) => j.deletedAt === null);
    },
    async create() {
      throw new Error("tidak dipakai");
    },
    async update() {
      throw new Error("tidak dipakai");
    },
    async softDelete() {
      throw new Error("tidak dipakai");
    },
    async countSlotAktif() {
      return 0;
    },
  };

  const loadUnitGraph = async () =>
    [...unitStore.values()]
      .filter((u) => u.deletedAt === null)
      .map((u) => ({
        id: u.id,
        parentId: u.parentId,
        jenisSatker: u.jenisSatker,
      }));

  const pegawaiRepo: IPegawaiRepository = {
    async findById(id) {
      return pegawaiStore.get(id) ?? null;
    },
    async findByNip() {
      throw new Error("tidak dipakai");
    },
    async findByKinaraUserId() {
      throw new Error("tidak dipakai");
    },
    async findByIds(ids) {
      return ids
        .map((id) => pegawaiStore.get(id))
        .filter((p): p is Pegawai => p !== undefined);
    },
    async findAll() {
      return { data: [...pegawaiStore.values()], total: pegawaiStore.size };
    },
    async create() {
      throw new Error("tidak dipakai");
    },
    async update() {
      throw new Error("tidak dipakai");
    },
    async delete() {
      throw new Error("tidak dipakai");
    },
  };

  const keanggotaanRepo: IKeanggotaanTimRepository = {
    async findAktifByPegawai(pegawaiId) {
      return keanggotaanRows.filter((k) => k.pegawaiId === pegawaiId && k.aktif);
    },
    async findAktifByPegawaiTimSatker(pegawaiId, timKerjaId, unitKerjaId) {
      return (
        keanggotaanRows.find(
          (k) =>
            k.pegawaiId === pegawaiId &&
            k.timKerjaId === timKerjaId &&
            k.unitKerjaId === unitKerjaId &&
            k.aktif,
        ) ?? null
      );
    },
    async findByTim(timKerjaId, opts) {
      const rows = keanggotaanRows.filter((k) => k.timKerjaId === timKerjaId);
      if (opts.termasukRiwayat) return rows;
      if (opts.pada) return rows.filter((k) => k.berlakuPada(opts.pada as Date));
      return rows.filter((k) => k.aktif);
    },
    async findRiwayatByPegawai() {
      return [];
    },
    async findRiwayatByTim() {
      return [];
    },
    async findAktifByTimDanJabatanPenugasan(timKerjaId, jabatanPenugasanId) {
      return keanggotaanRows.filter(
        (k) =>
          k.timKerjaId === timKerjaId &&
          k.jabatanPenugasanId === jabatanPenugasanId &&
          k.aktif,
      );
    },
    async findKetuaAktifPada(
      timKerjaId,
      unitKerjaId,
      kecualiPegawaiId,
      pada,
    ) {
      return (
        keanggotaanRows.find(
          (row) =>
            row.timKerjaId === timKerjaId &&
            row.unitKerjaId === unitKerjaId &&
            row.pegawaiId !== kecualiPegawaiId &&
            row.jabatanPenugasanId === "jp-ketua" &&
            row.berlakuPada(pada),
        ) ?? null
      );
    },
  };

  return {
    timStore,
    fungsiStore,
    jabatanStore,
    unitStore,
    pegawaiStore,
    keanggotaanRows,
    timRepo,
    fungsiRepo,
    jabatanRepo,
    loadUnitGraph,
    pegawaiRepo,
    keanggotaanRepo,
  };
}

function isiDuniaDasar() {
  const f = buatFakes();
  f.unitStore.set(
    "unit-tarakan",
    unitEntity({ id: "unit-tarakan", name: "BPS Kabupaten Tarakan", parentId: null }),
  );
  f.unitStore.set(
    "unit-tarakan-timur",
    unitEntity({
      id: "unit-tarakan-timur",
      code: "65001",
      name: "BPS Kecamatan Tarakan Timur",
      level: 2,
      parentId: "unit-tarakan",
      jenisSatker: null,
    }),
  );
  f.unitStore.set(
    "unit-nunukan",
    unitEntity({ id: "unit-nunukan", code: "6504", name: "BPS Kabupaten Nunukan" }),
  );
  f.unitStore.set(
    "unit-provinsi",
    unitEntity({
      id: "unit-provinsi",
      code: "6500P",
      name: "BPS Provinsi Kalimantan Utara",
      jenisSatker: "PROVINSI",
    }),
  );
  f.unitStore.set(
    "unit-yatim",
    unitEntity({
      id: "unit-yatim",
      code: "9999",
      name: "Unit tanpa jenis satker",
      jenisSatker: null,
      parentId: null,
    }),
  );
  f.fungsiStore.set("fungsi-statistik", fungsiEntity());
  f.jabatanStore.set("jp-ketua", jabatanEntity());
  f.jabatanStore.set(
    "jp-anggota",
    jabatanEntity({ id: "jp-anggota", kode: "ANGGOTA", nama: "Anggota Tim", sortOrder: 200 }),
  );
  f.timStore.set("tim-1", timEntity());
  return f;
}

describe("CreateTimKerja", () => {
  it("create tanpa slot → ValidationError", async () => {
    const f = isiDuniaDasar();

    const hasil = await new CreateTimKerja(f.timRepo, f.fungsiRepo, f.jabatanRepo).execute(
      createInput({ jabatanPenugasanIds: [] }),
    );

    assert.equal(hasil.ok, false);
    assert.ok(!hasil.ok && hasil.error instanceof ValidationError);
  });

  it("create tanpa cakupan → ValidationError", async () => {
    const f = isiDuniaDasar();

    const hasil = await new CreateTimKerja(f.timRepo, f.fungsiRepo, f.jabatanRepo).execute(
      createInput({ berlakuPadaJenisSatker: [] }),
    );

    assert.equal(hasil.ok, false);
    assert.ok(!hasil.ok && hasil.error instanceof ValidationError);
  });

  it("create nama kosong → ValidationError", async () => {
    const f = isiDuniaDasar();

    const hasil = await new CreateTimKerja(f.timRepo, f.fungsiRepo, f.jabatanRepo).execute(
      createInput({ nama: "   " }),
    );

    assert.equal(hasil.ok, false);
    assert.ok(!hasil.ok && hasil.error instanceof ValidationError);
    assert.ok(!hasil.ok && hasil.error.message === "Nama tim wajib diisi");
  });

  it("create fungsiTimId null sah", async () => {
    const f = isiDuniaDasar();

    const hasil = await new CreateTimKerja(f.timRepo, f.fungsiRepo, f.jabatanRepo).execute(
      createInput({ nama: "Tim Ad Hoc", fungsiTimId: null }),
    );

    assert.ok(hasil.ok);
    assert.equal(hasil.value.fungsiTimId, null);
    assert.equal(hasil.value.nama, "Tim Ad Hoc");
  });

  it("create fungsi tidak ada → NotFoundError", async () => {
    const f = isiDuniaDasar();

    const hasil = await new CreateTimKerja(f.timRepo, f.fungsiRepo, f.jabatanRepo).execute(
      createInput({ fungsiTimId: "fungsi-xyz" }),
    );

    assert.equal(hasil.ok, false);
    assert.ok(!hasil.ok && hasil.error instanceof NotFoundError);
  });
});

describe("UpdateTimKerja", () => {
  it("Update cabut slot yang masih punya anggota aktif → ConflictError", async () => {
    const f = isiDuniaDasar();
    f.keanggotaanRows.push(
      keanggotaanEntity({ jabatanPenugasanId: "jp-ketua" }),
    );

    const hasil = await new UpdateTimKerja(f.timRepo, f.jabatanRepo).execute({
      id: "tim-1",
      jabatanPenugasanIds: ["jp-anggota"],
    });

    assert.equal(hasil.ok, false);
    assert.ok(!hasil.ok && hasil.error instanceof ConflictError);
    assert.equal(
      !hasil.ok && hasil.error.message,
      "Slot jabatan penugasan masih memiliki keanggotaan aktif",
    );
  });

  it("Update menolak field fungsiTimId (kontrak input tidak memuatnya)", async () => {
    const f = isiDuniaDasar();
    const input: UpdateTimKerjaInput = { id: "tim-1", nama: "Nama Baru" };
    assert.equal("fungsiTimId" in input, false);

    const hasil = await new UpdateTimKerja(f.timRepo, f.jabatanRepo).execute({
      ...input,
      fungsiTimId: "fungsi-lain",
    } as UpdateTimKerjaInput);

    assert.ok(hasil.ok);
    assert.equal(hasil.value.nama, "Nama Baru");
    assert.equal(hasil.value.fungsiTimId, "fungsi-statistik");
  });
});

describe("DeleteTimKerja", () => {
  it("Delete menolak bila ada anggota aktif", async () => {
    const f = isiDuniaDasar();
    f.keanggotaanRows.push(keanggotaanEntity());

    const hasil = await new DeleteTimKerja(f.timRepo).execute({ id: "tim-1" });

    assert.equal(hasil.ok, false);
    assert.ok(!hasil.ok && hasil.error instanceof ConflictError);
    assert.equal(!hasil.ok && hasil.error.message, "Tim masih memiliki anggota aktif");
    assert.equal(f.timStore.get("tim-1")?.deletedAt, null);
  });

  it("soft delete tim tanpa anggota aktif → ok(undefined)", async () => {
    const f = isiDuniaDasar();

    const hasil = await new DeleteTimKerja(f.timRepo).execute({ id: "tim-1" });

    assert.ok(hasil.ok);
    assert.equal(hasil.value, undefined);
    assert.notEqual(f.timStore.get("tim-1")?.deletedAt, null);
  });

  it("tim tidak ada → NotFoundError", async () => {
    const f = isiDuniaDasar();

    const hasil = await new DeleteTimKerja(f.timRepo).execute({ id: "tim-xyz" });

    assert.equal(hasil.ok, false);
    assert.ok(!hasil.ok && hasil.error instanceof NotFoundError);
  });
});

describe("ListTimKerja", () => {
  it("UKK [PROVINSI] tidak masuk list bila filter jenisSatker KABUPATEN", async () => {
    const f = isiDuniaDasar();
    f.timStore.set(
      "tim-sosial",
      timEntity({
        id: "tim-sosial",
        nama: "Tim Sosial",
        berlakuPadaJenisSatker: ["PROVINSI", "KABUPATEN"],
      }),
    );

    const hasil = await new ListTimKerja(f.timRepo).execute({
      jenisSatker: "KABUPATEN",
    });

    assert.ok(hasil.ok);
    assert.equal(hasil.value.total, 1);
    assert.equal(hasil.value.rows[0]?.tim.id, "tim-sosial");
    assert.equal(hasil.value.rows[0]?.ringkasan.anggotaTotal, 0);
    assert.deepEqual(hasil.value.rows[0]?.ringkasan.slot, [
      { id: "jp-ketua" },
      { id: "jp-anggota" },
    ]);
  });

  it("unitKerjaIds tanpa jenis satker → daftar kosong (bukan tak terbatas)", async () => {
    const f = isiDuniaDasar();
    f.timStore.set(
      "tim-sosial",
      timEntity({
        id: "tim-sosial",
        nama: "Tim Sosial",
        berlakuPadaJenisSatker: ["KABUPATEN"],
      }),
    );

    const hasil = await new ListTimKerja(f.timRepo).execute({
      unitKerjaIds: ["unit-yatim"],
    });

    assert.ok(hasil.ok);
    assert.equal(hasil.value.total, 0);
    assert.deepEqual(hasil.value.rows, []);
  });

  it("unitKerjaIds [] → daftar kosong", async () => {
    const f = isiDuniaDasar();

    const hasil = await new ListTimKerja(f.timRepo).execute({ unitKerjaIds: [] });

    assert.ok(hasil.ok);
    assert.equal(hasil.value.total, 0);
    assert.deepEqual(hasil.value.rows, []);
  });
});

describe("GetTimKerja", () => {
  it("GetTimKerja: cakupan tidak irisan scope → NotFoundError", async () => {
    const f = isiDuniaDasar();

    const hasil = await new GetTimKerja(
      f.timRepo,
      f.keanggotaanRepo,
      f.pegawaiRepo,
      f.loadUnitGraph,
      () => NOW,
    ).execute({ id: "tim-1", unitKerjaIds: ["unit-tarakan"] });

    assert.equal(hasil.ok, false);
    assert.ok(!hasil.ok && hasil.error instanceof NotFoundError);
  });

  it("GetTimKerja: scope [] → NotFoundError", async () => {
    const f = isiDuniaDasar();

    const hasil = await new GetTimKerja(
      f.timRepo,
      f.keanggotaanRepo,
      f.pegawaiRepo,
      f.loadUnitGraph,
      () => NOW,
    ).execute({ id: "tim-1", unitKerjaIds: [] });

    assert.equal(hasil.ok, false);
    assert.ok(!hasil.ok && hasil.error instanceof NotFoundError);
  });

  it("GetTimKerja: anggota di luar subtree scope disaring; aktif tanpa LUAR_SATKER", async () => {
    const f = isiDuniaDasar();
    f.timStore.set(
      "tim-1",
      timEntity({ berlakuPadaJenisSatker: ["PROVINSI", "KABUPATEN"] }),
    );
    f.pegawaiStore.set("pegawai-1", pegawaiEntity());
    f.pegawaiStore.set(
      "pegawai-nunukan",
      pegawaiEntity({ id: "pegawai-nunukan", unitKerjaId: "unit-nunukan" }),
    );
    f.pegawaiStore.set(
      "pegawai-anak",
      pegawaiEntity({ id: "pegawai-anak", unitKerjaId: "unit-tarakan-timur" }),
    );
    f.keanggotaanRows.push(
      keanggotaanEntity({ id: "k-tarakan", unitKerjaId: "unit-tarakan" }),
      keanggotaanEntity({
        id: "k-nunukan",
        pegawaiId: "pegawai-nunukan",
        unitKerjaId: "unit-nunukan",
      }),
      keanggotaanEntity({
        id: "k-anak",
        pegawaiId: "pegawai-anak",
        unitKerjaId: "unit-tarakan-timur",
      }),
    );

    const hasil = await new GetTimKerja(
      f.timRepo,
      f.keanggotaanRepo,
      f.pegawaiRepo,
      f.loadUnitGraph,
      () => NOW,
    ).execute({ id: "tim-1", unitKerjaIds: ["unit-tarakan"] });

    assert.ok(hasil.ok);
    const ids = hasil.value.anggota.map((a) => a.keanggotaan.id).sort();
    assert.deepEqual(ids, ["k-anak", "k-tarakan"]);
    assert.ok(hasil.value.anggota.every((a) => a.anomali.length === 0));
  });

  it("GetTimKerja: jenis satker dari parent tidak terpotong pagination", async () => {
    const f = isiDuniaDasar();
    f.unitStore.clear();
    for (let i = 0; i < 25; i++) {
      const id = `unit-filler-${String(i).padStart(2, "0")}`;
      f.unitStore.set(
        id,
        unitEntity({
          id,
          code: `F${i}`,
          name: `Filler ${i}`,
          jenisSatker: null,
          parentId: null,
        }),
      );
    }
    f.unitStore.set(
      "unit-provinsi",
      unitEntity({
        id: "unit-provinsi",
        code: "6500P",
        name: "BPS Provinsi Kalimantan Utara",
        jenisSatker: "PROVINSI",
      }),
    );
    f.unitStore.set(
      "unit-bidang",
      unitEntity({
        id: "unit-bidang",
        code: "6500B",
        name: "Bidang Statistik Sosial",
        level: 2,
        parentId: "unit-provinsi",
        jenisSatker: null,
      }),
    );

    const graf = await f.loadUnitGraph();
    const jenisJikaPaged = jenisSatkerDariUnitIds(graf.slice(0, 20), [
      "unit-bidang",
    ]);
    assert.equal(jenisJikaPaged.size, 0);

    const hasil = await new GetTimKerja(
      f.timRepo,
      f.keanggotaanRepo,
      f.pegawaiRepo,
      f.loadUnitGraph,
      () => NOW,
    ).execute({ id: "tim-1", unitKerjaIds: ["unit-bidang"] });

    assert.ok(hasil.ok);
    assert.equal(hasil.value.tim.id, "tim-1");
  });

  it("tim tidak ada → NotFoundError", async () => {
    const f = isiDuniaDasar();

    const hasil = await new GetTimKerja(
      f.timRepo,
      f.keanggotaanRepo,
      f.pegawaiRepo,
      f.loadUnitGraph,
      () => NOW,
    ).execute({ id: "tim-xyz" });

    assert.equal(hasil.ok, false);
    assert.ok(!hasil.ok && hasil.error instanceof NotFoundError);
  });
});

describe("DeleteFungsiTim (carry-over)", () => {
  it("masih dipakai tim non-deleted → ConflictError", async () => {
    const f = isiDuniaDasar();

    const hasil = await new DeleteFungsiTim(f.fungsiRepo).execute({
      id: "fungsi-statistik",
    });

    assert.equal(hasil.ok, false);
    assert.ok(!hasil.ok && hasil.error instanceof ConflictError);
    assert.equal(f.fungsiStore.get("fungsi-statistik")?.deletedAt, null);
  });

  it("id tidak ada → NotFoundError", async () => {
    const f = isiDuniaDasar();

    const hasil = await new DeleteFungsiTim(f.fungsiRepo).execute({
      id: "fungsi-xyz",
    });

    assert.equal(hasil.ok, false);
    assert.ok(!hasil.ok && hasil.error instanceof NotFoundError);
  });
});

describe("CreateFungsiTim (carry-over)", () => {
  it("kode duplikat → ConflictError", async () => {
    const f = isiDuniaDasar();

    const hasil = await new CreateFungsiTim(f.fungsiRepo).execute({
      kode: "STAT",
      nama: "Tim Statistik Lain",
    });

    assert.equal(hasil.ok, false);
    assert.ok(!hasil.ok && hasil.error instanceof ConflictError);
    assert.equal(f.fungsiStore.size, 1);
  });
});

describe("UpdateFungsiTim (carry-over)", () => {
  it("id tidak ada → NotFoundError", async () => {
    const f = isiDuniaDasar();

    const hasil = await new UpdateFungsiTim(f.fungsiRepo).execute({
      id: "fungsi-xyz",
      nama: "Nama Baru",
    });

    assert.equal(hasil.ok, false);
    assert.ok(!hasil.ok && hasil.error instanceof NotFoundError);
  });
});

function buatDepsTambahAnggotaOrganik(overrides: {
  jabatanKetuaId?: string | null;
  jabatanKetuaNama?: string | null;
  kodePeran?: string;
  pegawaiStatus?: StatusPegawai;
  pegawaiUnitKerjaId?: string;
  pegawaiJabatanId?: string | null;
  ketuaAktifPada?: (tanggal: Date) => boolean;
} = {}) {
  const created: Array<{ pegawaiId: string }> = [];
  let pencarianKetua = 0;
  const store = {
    async findTimUntukKeanggotaan() {
      return {
        id: "tim-organik",
        jabatanKetuaId:
          overrides.jabatanKetuaId === undefined
            ? "jabatan-kasubbag"
            : overrides.jabatanKetuaId,
        jabatanKetuaNama:
          overrides.jabatanKetuaNama === undefined
            ? "Kepala Subbagian Umum"
            : overrides.jabatanKetuaNama,
        berlakuPadaJenisSatker: ["KABUPATEN"],
        slot: [
          {
            jabatanPenugasanId: "jp-dipilih",
            kode: overrides.kodePeran ?? "KETUA",
          },
        ],
      };
    },
    async findPegawaiRingkas() {
      return {
        id: "pegawai-calon",
        unitKerjaId: overrides.pegawaiUnitKerjaId ?? "unit-tarakan",
        status: overrides.pegawaiStatus ?? StatusPegawai.AKTIF,
        jabatanId:
          overrides.pegawaiJabatanId === undefined
            ? "jabatan-kasubbag"
            : overrides.pegawaiJabatanId,
      };
    },
    async findUnitSatker() {
      return { id: "unit-tarakan", jenisSatker: "KABUPATEN" };
    },
    async findKeanggotaanAktif() {
      return null;
    },
    async createDenganAudit(data: { pegawaiId: string }) {
      created.push(data);
      return {
        id: "keanggotaan-baru",
        timKerjaId: "tim-organik",
        unitKerjaId: "unit-tarakan",
        pegawaiId: data.pegawaiId,
        jabatanPenugasanId: "jp-dipilih",
        sumber: "MANUAL",
        tglMulai: NOW,
        tglSelesai: null,
        keterangan: null,
        createdAt: NOW,
        updatedAt: NOW,
      };
    },
  } as unknown as IKeanggotaanTimStore;

  const keanggotaanRepo = {
    async findKetuaAktifPada(
      _timKerjaId: string,
      _unitKerjaId: string,
      _kecualiPegawaiId: string,
      tanggal: Date,
    ) {
      pencarianKetua += 1;
      return overrides.ketuaAktifPada?.(tanggal)
        ? keanggotaanEntity({
            id: "ketua-lama",
            timKerjaId: "tim-organik",
            unitKerjaId: "unit-tarakan",
            pegawaiId: "pegawai-lain",
            jabatanPenugasanId: "jp-ketua",
          })
        : null;
    },
  } as unknown as IKeanggotaanTimRepository;

  return {
    store,
    keanggotaanRepo,
    created,
    get pencarianKetua() {
      return pencarianKetua;
    },
    loadUnitGraph: async () => [
      {
        id: "unit-tarakan",
        parentId: null,
        jenisSatker: "KABUPATEN" as const,
      },
    ],
  };
}

describe("TambahkanAnggotaTim — ketua tim organik", () => {
  it("menerima KETUA aktif dengan satker dan jabatan resmi yang disyaratkan", async () => {
    const d = buatDepsTambahAnggotaOrganik();

    const hasil = await new TambahkanAnggotaTim(
      d.store,
      d.loadUnitGraph,
      d.keanggotaanRepo,
    ).execute({
      timKerjaId: "tim-organik",
      pegawaiId: "pegawai-calon",
      unitKerjaId: "unit-tarakan",
      jabatanPenugasanId: "jp-dipilih",
      tanggalEfektif: NOW,
    });

    assert.ok(hasil.ok);
    assert.equal(d.created.length, 1);
    assert.equal(d.pencarianKetua, 1);
  });

  it("menolak KETUA organik yang tidak aktif dengan ConflictError bernama jabatan", async () => {
    const d = buatDepsTambahAnggotaOrganik({
      pegawaiStatus: StatusPegawai.NON_AKTIF,
    });

    const hasil = await new TambahkanAnggotaTim(
      d.store,
      d.loadUnitGraph,
      d.keanggotaanRepo,
    ).execute({
      timKerjaId: "tim-organik",
      pegawaiId: "pegawai-calon",
      unitKerjaId: "unit-tarakan",
      jabatanPenugasanId: "jp-dipilih",
      tanggalEfektif: NOW,
    });

    assert.equal(hasil.ok, false);
    assert.ok(!hasil.ok && hasil.error instanceof ConflictError);
    assert.match(!hasil.ok ? hasil.error.message : "", /Kepala Subbagian Umum/);
    assert.doesNotMatch(!hasil.ok ? hasil.error.message : "", /TIDAK_AKTIF/);
    assert.equal(d.created.length, 0);
  });

  it("menolak KETUA organik dari satker lain atau jabatan resmi lain", async () => {
    const d = buatDepsTambahAnggotaOrganik({
      pegawaiUnitKerjaId: "unit-nunukan",
      pegawaiJabatanId: "jabatan-statistisi",
    });

    const hasil = await new TambahkanAnggotaTim(
      d.store,
      d.loadUnitGraph,
      d.keanggotaanRepo,
    ).execute({
      timKerjaId: "tim-organik",
      pegawaiId: "pegawai-calon",
      unitKerjaId: "unit-tarakan",
      jabatanPenugasanId: "jp-dipilih",
      tanggalEfektif: NOW,
    });

    assert.equal(hasil.ok, false);
    assert.ok(!hasil.ok && hasil.error instanceof ConflictError);
    assert.match(!hasil.ok ? hasil.error.message : "", /Kepala Subbagian Umum/);
    assert.doesNotMatch(
      !hasil.ok ? hasil.error.message : "",
      /SATKER_BERBEDA|JABATAN_BERBEDA/,
    );
  });

  it("aturan katalog tidak berlaku pada tim teknis maupun peran non-KETUA", async () => {
    const teknis = buatDepsTambahAnggotaOrganik({
      jabatanKetuaId: null,
      jabatanKetuaNama: null,
      pegawaiJabatanId: "jabatan-lain",
    });
    const nonKetua = buatDepsTambahAnggotaOrganik({
      kodePeran: "ANGGOTA",
      pegawaiJabatanId: "jabatan-lain",
    });

    for (const d of [teknis, nonKetua]) {
      const hasil = await new TambahkanAnggotaTim(
        d.store,
        d.loadUnitGraph,
        d.keanggotaanRepo,
      ).execute({
        timKerjaId: "tim-organik",
        pegawaiId: "pegawai-calon",
        unitKerjaId: "unit-tarakan",
        jabatanPenugasanId: "jp-dipilih",
        tanggalEfektif: NOW,
      });

      assert.ok(hasil.ok);
      assert.equal(d.pencarianKetua, 0);
    }
  });

  it("ketua lain memblokir bila aktif pada tanggal efektif, termasuk tepat di tanggal akhir", async () => {
    const tanggalEfektif = new Date("2026-08-24T00:00:00.000Z");
    const tanggalAkhirKetuaLama = new Date("2026-08-24T23:59:59.000Z");
    const d = buatDepsTambahAnggotaOrganik({
      ketuaAktifPada: (tanggal) => tanggal <= tanggalAkhirKetuaLama,
    });

    const hasil = await new TambahkanAnggotaTim(
      d.store,
      d.loadUnitGraph,
      d.keanggotaanRepo,
    ).execute({
      timKerjaId: "tim-organik",
      pegawaiId: "pegawai-calon",
      unitKerjaId: "unit-tarakan",
      jabatanPenugasanId: "jp-dipilih",
      tanggalEfektif,
    });

    assert.equal(hasil.ok, false);
    assert.ok(!hasil.ok && hasil.error instanceof ConflictError);
    assert.match(!hasil.ok ? hasil.error.message : "", /Kepala Subbagian Umum/);
  });

  it("ketua yang baru mulai setelah tanggal efektif tidak memblokir", async () => {
    const tanggalEfektif = new Date("2026-08-24T00:00:00.000Z");
    const tanggalMulaiKetuaLain = new Date("2026-08-25T00:00:00.000Z");
    const d = buatDepsTambahAnggotaOrganik({
      ketuaAktifPada: (tanggal) => tanggal >= tanggalMulaiKetuaLain,
    });

    const hasil = await new TambahkanAnggotaTim(
      d.store,
      d.loadUnitGraph,
      d.keanggotaanRepo,
    ).execute({
      timKerjaId: "tim-organik",
      pegawaiId: "pegawai-calon",
      unitKerjaId: "unit-tarakan",
      jabatanPenugasanId: "jp-dipilih",
      tanggalEfektif,
    });

    assert.ok(hasil.ok);
  });
});

describe("PrismaKeanggotaanTimRepository.findKetuaAktifPada", () => {
  const rowKetua = (overrides: Partial<{
    id: string;
    pegawaiId: string;
    tglMulai: Date;
    tglSelesai: Date | null;
  }> = {}) => ({
    id: "ketua-lama",
    timKerjaId: "tim-organik",
    unitKerjaId: "unit-tarakan",
    pegawaiId: "pegawai-lain",
    jabatanPenugasanId: "jp-ketua",
    sumber: "MANUAL" as const,
    tglMulai: new Date("2026-01-01T00:00:00.000Z"),
    tglSelesai: null,
    keterangan: null,
    createdAt: NOW,
    updatedAt: NOW,
    ...overrides,
  });

  it("memakai peran KETUA, mengecualikan calon, dan menganggap tanggal akhir inklusif", async () => {
    let where: unknown;
    const prisma = {
      keanggotaanTim: {
        async findMany(args: { where: unknown }) {
          where = args.where;
          return [
            rowKetua({
              tglSelesai: new Date("2026-08-24T00:00:00.000Z"),
            }),
          ];
        },
      },
    } as unknown as PrismaClient;

    const hasil = await new PrismaKeanggotaanTimRepository(
      prisma,
    ).findKetuaAktifPada(
      "tim-organik",
      "unit-tarakan",
      "pegawai-calon",
      new Date("2026-08-24T12:00:00.000Z"),
    );

    assert.equal(hasil?.id, "ketua-lama");
    assert.deepEqual(where, {
      timKerjaId: "tim-organik",
      unitKerjaId: "unit-tarakan",
      pegawaiId: { not: "pegawai-calon" },
      jabatanPenugasan: { kode: "KETUA", deletedAt: null },
    });
  });

  it("tidak menganggap ketua yang baru mulai esok hari sebagai aktif", async () => {
    const prisma = {
      keanggotaanTim: {
        async findMany() {
          return [
            rowKetua({
              tglMulai: new Date("2026-08-25T00:00:00.000Z"),
            }),
          ];
        },
      },
    } as unknown as PrismaClient;

    const hasil = await new PrismaKeanggotaanTimRepository(
      prisma,
    ).findKetuaAktifPada(
      "tim-organik",
      "unit-tarakan",
      "pegawai-calon",
      new Date("2026-08-24T12:00:00.000Z"),
    );

    assert.equal(hasil, null);
  });
});
