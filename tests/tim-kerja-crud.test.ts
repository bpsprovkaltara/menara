/**
 * Unit test: use case CRUD tim kerja (spec §5.3 tabel "Tim kerja") plus
 * carry-over review Task 5 untuk use case fungsi tim.
 *
 * Invariant yang dijaga di sini:
 *
 * - tim tidak bisa dihapus selama masih ada anggota aktif jenis apa pun
 *   (`SECONDARY` pun menghalangi);
 * - fungsi tim tidak bisa dihapus selama masih dipakai tim non-deleted;
 * - kombinasi unit+fungsi unik di antara tim non-deleted;
 * - `nama` kosong diturunkan dari `fungsi.nama` + nama unit;
 * - ringkasan list memisahkan anggota primary/secondary dan membawa nama
 *   ketua;
 * - anomali `LUAR_SATKER` hanya untuk baris `PRIMARY` lintas subtree —
 *   `SECONDARY` lintas satker sah (wiring `ringkasAnomaliTim` +
 *   `kumpulkanSubtreeUnit`).
 *
 * Fake repo in-memory mengikuti pola `tests/kepala-satker.test.ts`.
 */

import assert from "node:assert/strict";
import { describe, it } from "vitest";
import { ListTimKerja } from "../src/core/use-cases/tim-kerja/ListTimKerja";
import { GetTimKerja } from "../src/core/use-cases/tim-kerja/GetTimKerja";
import { CreateTimKerja } from "../src/core/use-cases/tim-kerja/CreateTimKerja";
import { UpdateTimKerja } from "../src/core/use-cases/tim-kerja/UpdateTimKerja";
import { DeleteTimKerja } from "../src/core/use-cases/tim-kerja/DeleteTimKerja";
import { CreateFungsiTim } from "../src/core/use-cases/tim-kerja/CreateFungsiTim";
import { UpdateFungsiTim } from "../src/core/use-cases/tim-kerja/UpdateFungsiTim";
import { DeleteFungsiTim } from "../src/core/use-cases/tim-kerja/DeleteFungsiTim";
import type { ITimKerjaRepository } from "../src/core/repositories/ITimKerjaRepository";
import type { IFungsiTimRepository } from "../src/core/repositories/IFungsiTimRepository";
import type { IUnitKerjaRepository, UnitKerjaFilter } from "../src/core/repositories/IUnitKerjaRepository";
import type { IKeanggotaanTimRepository } from "../src/core/repositories/IKeanggotaanTimRepository";
import type { IPegawaiRepository, PegawaiFilter } from "../src/core/repositories/IPegawaiRepository";
import { TimKerja } from "../src/core/entities/TimKerja";
import { FungsiTim } from "../src/core/entities/FungsiTim";
import { UnitKerja } from "../src/core/entities/UnitKerja";
import { Pegawai } from "../src/core/entities/Pegawai";
import { KeanggotaanTim } from "../src/core/entities/KeanggotaanTim";
import { ConflictError, NotFoundError } from "../src/core/errors/domain-error";
import { StatusPegawai } from "../src/generated/prisma/client";

const NOW = new Date("2026-08-24T00:00:00.000Z");

function timEntity(overrides: Partial<Parameters<typeof TimKerja.reconstitute>[0]> = {}) {
  return TimKerja.reconstitute({
    id: "tim-1",
    unitKerjaId: "unit-tarakan",
    fungsiTimId: "fungsi-statistik",
    nama: "Tim Statistik BPS Kabupaten Tarakan",
    deskripsi: null,
    kodeEksternal: null,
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

function unitEntity(overrides: Partial<Parameters<typeof UnitKerja.reconstitute>[0]> = {}) {
  return UnitKerja.reconstitute({
    id: "unit-tarakan",
    code: "6500",
    name: "BPS Kabupaten Tarakan",
    level: 1,
    parentId: null,
    kepalaId: null,
    formasiKepalaId: null,
    sortOrder: 1,
    kodeBps: "6500",
    kodeOrg: "92000",
    jenisSatker: "KABUPATEN",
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
    pegawaiId: "pegawai-1",
    peran: "ANGGOTA",
    jenis: "PRIMARY",
    sumber: "MANUAL",
    tglMulai: new Date("2026-01-01"),
    tglSelesai: null,
    keterangan: null,
    createdAt: NOW,
    updatedAt: NOW,
    ...overrides,
  });
}

function buatFakes() {
  const timStore = new Map<string, TimKerja>();
  const fungsiStore = new Map<string, FungsiTim>();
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
      let rows = [...timStore.values()].filter((t) => t.deletedAt === null);
      if (filter.unitKerjaId) {
        rows = rows.filter((t) => t.unitKerjaId === filter.unitKerjaId);
      }
      if (filter.unitKerjaIds) {
        rows = rows.filter((t) => filter.unitKerjaIds?.includes(t.unitKerjaId));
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
        unitKerjaId: dto.unitKerjaId,
        fungsiTimId: dto.fungsiTimId,
        nama: dto.nama ?? "",
        deskripsi: dto.deskripsi ?? null,
        kodeEksternal: null,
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
      const next = TimKerja.reconstitute({ ...existing.toJSON(), ...dto, updatedAt: NOW });
      timStore.set(id, next);
      return next;
    },
    async softDelete(id) {
      const existing = timStore.get(id);
      if (!existing) throw new Error(`tim ${id} tidak ada`);
      timStore.set(id, TimKerja.reconstitute({ ...existing.toJSON(), deletedAt: NOW }));
    },
    async countAnggotaAktif(timKerjaId) {
      const aktif = keanggotaanRows.filter(
        (k) => k.timKerjaId === timKerjaId && k.aktif,
      );
      return {
        total: aktif.length,
        primary: aktif.filter((k) => k.utama).length,
        secondary: aktif.filter((k) => !k.utama).length,
      };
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

  const unitRepo: IUnitKerjaRepository = {
    async findById(id) {
      return unitStore.get(id) ?? null;
    },
    async findByCode() {
      return null;
    },
    async findAll(_filter: UnitKerjaFilter) {
      return { data: [...unitStore.values()], total: unitStore.size };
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
    async findAll(_filter: PegawaiFilter) {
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
    async findPrimaryAktifByPegawai(pegawaiId) {
      return (
        keanggotaanRows.find(
          (k) => k.pegawaiId === pegawaiId && k.aktif && k.utama,
        ) ?? null
      );
    },
    async findAktifByPegawaiDanTim(pegawaiId, timKerjaId) {
      return (
        keanggotaanRows.find(
          (k) =>
            k.pegawaiId === pegawaiId &&
            k.timKerjaId === timKerjaId &&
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
    async findRiwayatByPegawai(pegawaiId) {
      return keanggotaanRows
        .filter((k) => k.pegawaiId === pegawaiId)
        .map((keanggotaan) => ({
          keanggotaan,
          timNama: "Tim Contoh",
          fungsiKode: "SOSIAL",
          fungsiNama: "Tim Sosial",
        }));
    },
    async findKetuaAktif(timKerjaId) {
      return (
        keanggotaanRows.find(
          (k) => k.timKerjaId === timKerjaId && k.peran === "KETUA" && k.aktif,
        ) ?? null
      );
    },
  };

  return {
    timStore,
    fungsiStore,
    unitStore,
    pegawaiStore,
    keanggotaanRows,
    timRepo,
    fungsiRepo,
    unitRepo,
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
    }),
  );
  f.unitStore.set(
    "unit-nunukan",
    unitEntity({ id: "unit-nunukan", code: "6504", name: "BPS Kabupaten Nunukan" }),
  );
  f.fungsiStore.set("fungsi-statistik", fungsiEntity());
  f.timStore.set("tim-1", timEntity());
  return f;
}

describe("DeleteTimKerja", () => {
  it("menolak hapus tim yang masih memiliki anggota aktif (SECONDARY pun) → ConflictError", async () => {
    const f = isiDuniaDasar();
    f.pegawaiStore.set("pegawai-sec", pegawaiEntity({ id: "pegawai-sec" }));
    f.keanggotaanRows.push(
      keanggotaanEntity({
        id: "k-sec",
        pegawaiId: "pegawai-sec",
        jenis: "SECONDARY",
      }),
    );

    const hasil = await new DeleteTimKerja(f.timRepo).execute({ id: "tim-1" });

    assert.equal(hasil.ok, false);
    assert.ok(!hasil.ok && hasil.error instanceof ConflictError);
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

describe("DeleteFungsiTim (carry-over review Task 5)", () => {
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

describe("CreateFungsiTim (carry-over review Task 5)", () => {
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

describe("UpdateFungsiTim (carry-over review Task 5)", () => {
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

describe("CreateTimKerja", () => {
  it("kombinasi unit+fungsi sudah ada (non-deleted) → ConflictError", async () => {
    const f = isiDuniaDasar();

    const hasil = await new CreateTimKerja(f.timRepo, f.fungsiRepo, f.unitRepo).execute({
      unitKerjaId: "unit-tarakan",
      fungsiTimId: "fungsi-statistik",
      nama: "Nama lain, kombinasi sama",
    });

    assert.equal(hasil.ok, false);
    assert.ok(!hasil.ok && hasil.error instanceof ConflictError);
    assert.equal(f.timStore.size, 1);
  });

  it("nama kosong/whitespace diturunkan dari fungsi.nama + unit.name", async () => {
    const f = isiDuniaDasar();
    f.fungsiStore.set(
      "fungsi-ips",
      fungsiEntity({ id: "fungsi-ips", kode: "IPS", nama: "Tim Integrasi" }),
    );

    const tanpaNama = await new CreateTimKerja(f.timRepo, f.fungsiRepo, f.unitRepo).execute({
      unitKerjaId: "unit-nunukan",
      fungsiTimId: "fungsi-statistik",
    });
    const spasi = await new CreateTimKerja(f.timRepo, f.fungsiRepo, f.unitRepo).execute({
      unitKerjaId: "unit-tarakan",
      fungsiTimId: "fungsi-ips",
      nama: "   ",
    });

    assert.ok(tanpaNama.ok);
    assert.equal(tanpaNama.value.nama, "Tim Statistik BPS Kabupaten Nunukan");
    assert.ok(spasi.ok);
    assert.equal(spasi.value.nama, "Tim Integrasi BPS Kabupaten Tarakan");
  });

  it("unit tidak ada → NotFoundError", async () => {
    const f = isiDuniaDasar();

    const hasil = await new CreateTimKerja(f.timRepo, f.fungsiRepo, f.unitRepo).execute({
      unitKerjaId: "unit-xyz",
      fungsiTimId: "fungsi-statistik",
    });

    assert.equal(hasil.ok, false);
    assert.ok(!hasil.ok && hasil.error instanceof NotFoundError);
  });

  it("fungsi tidak ada → NotFoundError", async () => {
    const f = isiDuniaDasar();

    const hasil = await new CreateTimKerja(f.timRepo, f.fungsiRepo, f.unitRepo).execute({
      unitKerjaId: "unit-tarakan",
      fungsiTimId: "fungsi-xyz",
    });

    assert.equal(hasil.ok, false);
    assert.ok(!hasil.ok && hasil.error instanceof NotFoundError);
  });
});

describe("ListTimKerja", () => {
  it("ringkasan membawa ketua (id + nama dari pegawai) dan anggota terpisah primary/secondary", async () => {
    const f = isiDuniaDasar();
    f.timStore.set(
      "tim-2",
      timEntity({
        id: "tim-2",
        unitKerjaId: "unit-nunukan",
        nama: "Tim Statistik BPS Kabupaten Nunukan",
      }),
    );
    f.pegawaiStore.set(
      "pegawai-ketua",
      pegawaiEntity({ id: "pegawai-ketua", namaLengkap: "Budi Santoso" }),
    );
    f.pegawaiStore.set("pegawai-sec", pegawaiEntity({ id: "pegawai-sec" }));
    f.keanggotaanRows.push(
      keanggotaanEntity({
        id: "k-ketua",
        timKerjaId: "tim-2",
        pegawaiId: "pegawai-ketua",
        peran: "KETUA",
        jenis: "PRIMARY",
      }),
      keanggotaanEntity({
        id: "k-sec",
        timKerjaId: "tim-2",
        pegawaiId: "pegawai-sec",
        jenis: "SECONDARY",
      }),
    );

    const hasil = await new ListTimKerja(
      f.timRepo,
      f.keanggotaanRepo,
      f.pegawaiRepo,
    ).execute({});

    assert.ok(hasil.ok);
    assert.equal(hasil.value.total, 2);
    const tim2 = hasil.value.rows.find((r) => r.tim.id === "tim-2");
    assert.ok(tim2);
    assert.deepEqual(tim2.ringkasan, {
      ketua: { pegawaiId: "pegawai-ketua", nama: "Budi Santoso" },
      anggota: { total: 2, primary: 1, secondary: 1 },
    });
  });

  it("tim tanpa ketua → ringkasan.ketua null dan anggota nol", async () => {
    const f = isiDuniaDasar();

    const hasil = await new ListTimKerja(
      f.timRepo,
      f.keanggotaanRepo,
      f.pegawaiRepo,
    ).execute({});

    assert.ok(hasil.ok);
    const tim1 = hasil.value.rows.find((r) => r.tim.id === "tim-1");
    assert.ok(tim1);
    assert.equal(tim1.ringkasan.ketua, null);
    assert.deepEqual(tim1.ringkasan.anggota, { total: 0, primary: 0, secondary: 0 });
  });
});

describe("GetTimKerja", () => {
  it("anggota PRIMARY lintas satker → anomali LUAR_SATKER; PRIMARY di unit anak subtree → bersih", async () => {
    const f = isiDuniaDasar();
    f.pegawaiStore.set(
      "pegawai-luar",
      pegawaiEntity({ id: "pegawai-luar", unitKerjaId: "unit-nunukan" }),
    );
    f.pegawaiStore.set(
      "pegawai-anak",
      pegawaiEntity({ id: "pegawai-anak", unitKerjaId: "unit-tarakan-timur" }),
    );
    f.keanggotaanRows.push(
      keanggotaanEntity({
        id: "k-luar",
        pegawaiId: "pegawai-luar",
        jenis: "PRIMARY",
      }),
      keanggotaanEntity({
        id: "k-anak",
        pegawaiId: "pegawai-anak",
        jenis: "PRIMARY",
      }),
    );

    const hasil = await new GetTimKerja(
      f.timRepo,
      f.keanggotaanRepo,
      f.pegawaiRepo,
      f.unitRepo,
      () => NOW,
    ).execute({ id: "tim-1" });

    assert.ok(hasil.ok);
    assert.equal(hasil.value.tim.id, "tim-1");
    const luar = hasil.value.anggota.find(
      (a) => a.keanggotaan.pegawaiId === "pegawai-luar",
    );
    assert.ok(luar);
    assert.deepEqual(luar.anomali, [{ kode: "LUAR_SATKER" }]);
    assert.equal(luar.pegawai?.nama, "Andi Pegawai");
    assert.equal(luar.pegawai?.unitKerjaId, "unit-nunukan");
    const anak = hasil.value.anggota.find(
      (a) => a.keanggotaan.pegawaiId === "pegawai-anak",
    );
    assert.ok(anak);
    assert.deepEqual(anak.anomali, []);
  });

  it("anggota SECONDARY lintas satker → tanpa anomali (keadaan sah)", async () => {
    const f = isiDuniaDasar();
    f.pegawaiStore.set(
      "pegawai-luar",
      pegawaiEntity({ id: "pegawai-luar", unitKerjaId: "unit-nunukan" }),
    );
    f.keanggotaanRows.push(
      keanggotaanEntity({
        id: "k-luar",
        pegawaiId: "pegawai-luar",
        jenis: "SECONDARY",
      }),
    );

    const hasil = await new GetTimKerja(
      f.timRepo,
      f.keanggotaanRepo,
      f.pegawaiRepo,
      f.unitRepo,
      () => NOW,
    ).execute({ id: "tim-1" });

    assert.ok(hasil.ok);
    assert.equal(hasil.value.anggota.length, 1);
    assert.deepEqual(hasil.value.anggota[0]?.anomali, []);
  });

  it("tim tidak ada → NotFoundError", async () => {
    const f = isiDuniaDasar();

    const hasil = await new GetTimKerja(
      f.timRepo,
      f.keanggotaanRepo,
      f.pegawaiRepo,
      f.unitRepo,
      () => NOW,
    ).execute({ id: "tim-xyz" });

    assert.equal(hasil.ok, false);
    assert.ok(!hasil.ok && hasil.error instanceof NotFoundError);
  });
});
