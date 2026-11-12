/**
 * Test use case: Pegawai CRUD (Create/Get/List/Update/Delete).
 *
 * Fake repository in-memory; fokus pada validasi domain, DTO mapping
 * (default null/PEGAWAI/AKTIF), dan kontrak error terketik. Tidak menyentuh
 * Prisma — itu tanggung jawab integration test terpisah.
 */

import assert from "node:assert/strict";
import { beforeEach, describe, it, vi } from "bun:test";
import { CreatePegawai } from "../src/core/use-cases/pegawai/CreatePegawai";
import { GetPegawai } from "../src/core/use-cases/pegawai/GetPegawai";
import { ListPegawai } from "../src/core/use-cases/pegawai/ListPegawai";
import { UpdatePegawai } from "../src/core/use-cases/pegawai/UpdatePegawai";
import { DeletePegawai } from "../src/core/use-cases/pegawai/DeletePegawai";
import type {
  IPegawaiRepository,
  PegawaiFilter,
  CreatePegawaiDTO,
  UpdatePegawaiDTO,
} from "../src/core/repositories/IPegawaiRepository";
import { Pegawai } from "../src/core/entities/Pegawai";
import { OrganizationRole, StatusPegawai } from "@/generated/prisma/client";

function entity(id: string, overrides: Record<string, unknown> = {}): Pegawai {
  return Pegawai.reconstitute({
    id,
    kinaraUserId: null,
    unitKerjaId: "unit-1",
    atasanId: null,
    nip: `nip-${id}`,
    nipBps: null,
    namaLengkap: `Nama ${id}`,
    email: `${id}@example.test`,
    nomorHp: null,
    username: null,
    jabatan: "Statistisi",
    jabatanPenugasan: null,
    jenisJabatan: "FUNGSIONAL",
    jenjangJabatanId: null,
    golongan: "III/a",
    golonganId: null,
    eselon: null,
    role: OrganizationRole.PEGAWAI,
    status: StatusPegawai.AKTIF,
    statusKepegawaian: null,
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
    createdAt: new Date("2026-01-01"),
    updatedAt: new Date("2026-01-01"),
    deletedAt: null,
    ...overrides,
  });
}

function fakePegawaiRepo(seed: Pegawai[] = []): IPegawaiRepository & {
  store: Map<string, Pegawai>;
  createSpy: ReturnType<typeof vi.fn>;
  updateSpy: ReturnType<typeof vi.fn>;
  deleteSpy: ReturnType<typeof vi.fn>;
  findByKinaraSpy: ReturnType<typeof vi.fn>;
} {
  const store = new Map<string, Pegawai>(seed.map((p) => [p.id, p]));
  const createSpy = vi.fn(async (dto: CreatePegawaiDTO) => {
    const p = entity(dto.id, { ...dto });
    store.set(p.id, p);
    return p;
  });
  const updateSpy = vi.fn(async (id: string, dto: UpdatePegawaiDTO) => {
    const existing = store.get(id)!;
    const p = entity(id, { ...existing.toJSON(), ...dto });
    store.set(id, p);
    return p;
  });
  const deleteSpy = vi.fn(async (id: string) => {
    store.set(id, entity(id, { ...store.get(id)!.toJSON(), deletedAt: new Date() }));
  });
  const findByKinaraSpy = vi.fn(async (kinaraUserId: string) => {
    for (const p of store.values()) {
      if (p.kinaraUserId === kinaraUserId && p.deletedAt === null) return p;
    }
    return null;
  });
  return {
    store,
    createSpy,
    updateSpy,
    deleteSpy,
    findByKinaraSpy,
    async findById(id) {
      return store.get(id) ?? null;
    },
    async findByNip(nip) {
      for (const p of store.values()) {
        if (p.nip === nip && p.deletedAt === null) return p;
      }
      return null;
    },
    findByKinaraUserId: findByKinaraSpy,
    async findByIds(ids) {
      return ids.map((id) => store.get(id)).filter((p): p is Pegawai => !!p);
    },
    async findAll(filter: PegawaiFilter) {
      let data = [...store.values()].filter((p) => p.deletedAt === null);
      if (filter.search) {
        data = data.filter((p) => p.namaLengkap.includes(filter.search!));
      }
      const total = data.length;
      return { data, total };
    },
    create: createSpy,
    update: updateSpy,
    delete: deleteSpy,
  };
}

const baseInput = {
  unitKerjaId: "unit-1",
  nip: "198001012005011001",
  namaLengkap: "Pegawai Baru",
  email: "baru@example.test",
  jabatan: "Statistisi",
  jenisJabatan: "FUNGSIONAL" as const,
  golongan: "III/a",
  tanggalMasuk: new Date("2020-01-01"),
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe("CreatePegawai", () => {
  it("happy path → ok, create dipanggil dgn id UUID + field opsional default null/PEGAWAI/AKTIF", async () => {
    const repo = fakePegawaiRepo();
    const result = await new CreatePegawai(repo).execute(baseInput);
    assert.equal(result.ok, true);
    assert.equal(repo.createSpy.mock.calls.length, 1);
    const dto = repo.createSpy.mock.calls[0][0];
    assert.match(dto.id, /^[0-9a-f-]{36}$/i);
    assert.equal(dto.kinaraUserId, null);
    assert.equal(dto.role, OrganizationRole.PEGAWAI);
    assert.equal(dto.status, StatusPegawai.AKTIF);
    assert.equal(dto.nipBps, null);
  });

  it("duplikat NIP → err ConflictError, create tidak dipanggil", async () => {
    const repo = fakePegawaiRepo([entity("p-1", { nip: baseInput.nip })]);
    const result = await new CreatePegawai(repo).execute(baseInput);
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.error.code, "CONFLICT");
    assert.equal(repo.createSpy.mock.calls.length, 0);
  });

  it("duplikat kinaraUserId (saat disediakan) → err ConflictError, create tidak dipanggil", async () => {
    const repo = fakePegawaiRepo([entity("p-1", { kinaraUserId: "kinara-1" })]);
    const result = await new CreatePegawai(repo).execute({ ...baseInput, kinaraUserId: "kinara-1" });
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.error.code, "CONFLICT");
    assert.equal(repo.createSpy.mock.calls.length, 0);
  });

  it("kinaraUserId diomit → findByKinaraUserId tidak dipanggil, create jalan", async () => {
    const repo = fakePegawaiRepo();
    const result = await new CreatePegawai(repo).execute(baseInput);
    assert.equal(result.ok, true);
    assert.equal(repo.findByKinaraSpy.mock.calls.length, 0);
    assert.equal(repo.createSpy.mock.calls.length, 1);
  });
});

describe("GetPegawai", () => {
  it("execute(id) ditemukan → ok; tidak ditemukan → NotFoundError", async () => {
    const repo = fakePegawaiRepo([entity("p-1")]);
    const found = await new GetPegawai(repo).execute("p-1");
    assert.equal(found.ok, true);
    const missing = await new GetPegawai(repo).execute("p-hilang");
    assert.equal(missing.ok, false);
    if (!missing.ok) assert.equal(missing.error.code, "NOT_FOUND");
  });

  it("executeByNip(nip) ditemukan → ok; tidak ditemukan → NotFoundError", async () => {
    const repo = fakePegawaiRepo([entity("p-1", { nip: "NIP-X" })]);
    const found = await new GetPegawai(repo).executeByNip("NIP-X");
    assert.equal(found.ok, true);
    const missing = await new GetPegawai(repo).executeByNip("NIP-Y");
    assert.equal(missing.ok, false);
    if (!missing.ok) assert.equal(missing.error.code, "NOT_FOUND");
  });
});

describe("ListPegawai", () => {
  it("execute(filter) → passthrough ke findAll, bungkus ok({data,total})", async () => {
    const repo = fakePegawaiRepo([entity("p-1"), entity("p-2")]);
    const result = await new ListPegawai(repo).execute({ search: "Nama" });
    assert.equal(result.ok, true);
    if (result.ok) {
      assert.equal(result.value.total, 2);
      assert.equal(result.value.data.length, 2);
    }
  });

  it("executeByIds(ids) → passthrough ke findByIds, bungkus ok(array)", async () => {
    const repo = fakePegawaiRepo([entity("p-1"), entity("p-2")]);
    const result = await new ListPegawai(repo).executeByIds(["p-1", "p-2", "p-hilang"]);
    assert.equal(result.ok, true);
    if (result.ok) assert.equal(result.value.length, 2);
  });
});

describe("UpdatePegawai", () => {
  it("happy path → ok, repo.update dipanggil dgn id+data", async () => {
    const repo = fakePegawaiRepo([entity("p-1")]);
    const result = await new UpdatePegawai(repo).execute("p-1", { namaLengkap: "Nama Baru" });
    assert.equal(result.ok, true);
    assert.equal(repo.updateSpy.mock.calls.length, 1);
    assert.equal(repo.updateSpy.mock.calls[0][0], "p-1");
  });

  it("tidak ditemukan → NotFoundError, update tidak dipanggil", async () => {
    const repo = fakePegawaiRepo();
    const result = await new UpdatePegawai(repo).execute("p-hilang", { namaLengkap: "X" });
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.error.code, "NOT_FOUND");
    assert.equal(repo.updateSpy.mock.calls.length, 0);
  });

  it("update email berbeda tetap memanggil repo.update (blok dead-code no-op, dokumentasi perilaku)", async () => {
    const repo = fakePegawaiRepo([entity("p-1", { email: "lama@example.test" })]);
    const result = await new UpdatePegawai(repo).execute("p-1", { email: "baru@example.test" });
    assert.equal(result.ok, true);
    assert.equal(repo.updateSpy.mock.calls.length, 1);
  });
});

describe("DeletePegawai", () => {
  it("happy path → ok, repo.delete dipanggil dgn id", async () => {
    const repo = fakePegawaiRepo([entity("p-1")]);
    const result = await new DeletePegawai(repo).execute("p-1");
    assert.equal(result.ok, true);
    assert.equal(repo.deleteSpy.mock.calls.length, 1);
    assert.equal(repo.deleteSpy.mock.calls[0][0], "p-1");
  });

  it("tidak ditemukan → NotFoundError, delete tidak dipanggil", async () => {
    const repo = fakePegawaiRepo();
    const result = await new DeletePegawai(repo).execute("p-hilang");
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.error.code, "NOT_FOUND");
    assert.equal(repo.deleteSpy.mock.calls.length, 0);
  });
});
