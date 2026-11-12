import { beforeEach, describe, expect, it, vi } from "bun:test";
import { hoisted } from "./helpers/bun-compat";
import { NextRequest } from "next/server";
import { AuthenticationError } from "../src/core/errors/domain-error";

const mocks = hoisted(() => ({
  requireApiClient: vi.fn(),
  findLatest: vi.fn(),
  findChanges: vi.fn(),
  findPegawai: vi.fn(),
  countPegawai: vi.fn(),
}));

vi.mock("@/infrastructure/auth/api-client.middleware", () => ({
  requireApiClient: mocks.requireApiClient,
}));

vi.mock("@/infrastructure/database/prisma/client", () => {
  const tx = {
    pegawai: {
      findMany: mocks.findPegawai,
      count: mocks.countPegawai,
    },
  };
  return {
    prisma: {
      pegawaiChangeLog: {
        findFirst: mocks.findLatest,
        findMany: mocks.findChanges,
      },
      $transaction: vi.fn(async (callback: (client: typeof tx) => unknown) =>
        callback(tx),
      ),
    },
  };
});

import { GET as getChanges } from "../src/app/api/sync/v1/pegawai/changes/route";
import { GET as getSnapshot } from "../src/app/api/sync/v1/pegawai/snapshot/route";

const unitKerja = { id: "unit-1", code: "6500", kodeBps: "6500", name: "Provinsi" };
const pegawai = {
  id: "pegawai-1", nip: "199001012020011001", nipBps: null,
  namaLengkap: "Pegawai Uji", email: "uji@example.test", nomorHp: null,
  foto: null, username: null, unitKerjaId: unitKerja.id, unitKerja,
  atasanId: null, jabatan: "Statistisi", jabatanPenugasan: null,
  jenisJabatan: "FUNGSIONAL", jenjangJabatanId: null, golongan: "III/a",
  golonganId: null, eselon: null, status: "AKTIF", statusKepegawaian: "PNS",
  tmtCpns: null, tmtGolongan: null, tmtJabatan: null,
  tanggalMasuk: new Date("2020-01-01T00:00:00.000Z"),
  updatedAt: new Date("2026-07-20T00:00:00.000Z"), deletedAt: null,
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requireApiClient.mockResolvedValue({ id: "client", scopes: ["pegawai:read"] });
  mocks.findLatest.mockResolvedValue({ id: BigInt(10) });
  mocks.findChanges.mockResolvedValue([]);
  mocks.findPegawai.mockResolvedValue([]);
  mocks.countPegawai.mockResolvedValue(0);
});

describe("GET pegawai changes", () => {
  it("returns flattened metadata, ordered events, and a tombstone", async () => {
    mocks.findChanges.mockResolvedValue([
      { id: BigInt(8), action: "UPSERT", source: "crud-api", occurredAt: new Date("2026-07-20T00:00:00Z"), payload: { ...pegawai, deleted: false } },
      { id: BigInt(9), action: "DELETE", source: "crud-api", occurredAt: new Date("2026-07-20T00:01:00Z"), payload: { ...pegawai, deleted: true } },
    ]);
    const response = await getChanges(new NextRequest("http://test/api?since=7&limit=2"));
    const body = await response.json();

    expect(body.meta).toBeUndefined();
    expect(body).toMatchObject({ success: true, nextCursor: "9", hasMore: false });
    expect(body.data).toHaveLength(2);
    expect(body.data[0]).toMatchObject({ cursor: "8", action: "UPSERT" });
    expect(body.data[1]).toMatchObject({ cursor: "9", action: "DELETE", pegawai: { deleted: true } });
    expect(mocks.findChanges).toHaveBeenCalledWith(expect.objectContaining({ take: 3, orderBy: { id: "asc" } }));
  });

  it.each(["-1", "1.5", "abc", ""])("rejects invalid cursor %j", async (since) => {
    const response = await getChanges(new NextRequest(`http://test/api?since=${encodeURIComponent(since)}`));
    expect(response.status).toBe(400);
  });

  it("rejects a cursor ahead of the high-water mark", async () => {
    const response = await getChanges(new NextRequest("http://test/api?since=11"));
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ code: "VALIDATION_ERROR" });
  });

  it("returns the same cursor for an empty changelog and defaults an invalid limit", async () => {
    mocks.findLatest.mockResolvedValue(null);
    const response = await getChanges(new NextRequest("http://test/api?since=0&limit=invalid"));
    expect(await response.json()).toMatchObject({ nextCursor: "0", hasMore: false });
    expect(mocks.findChanges).toHaveBeenCalledWith(expect.objectContaining({ take: 501 }));
  });

  it("maps API-client authentication failure to 401", async () => {
    mocks.requireApiClient.mockRejectedValue(new AuthenticationError("invalid key"));
    const response = await getChanges(new NextRequest("http://test/api?since=0"));
    expect(response.status).toBe(401);
    expect(mocks.findChanges).not.toHaveBeenCalled();
  });
});

describe("GET pegawai snapshot", () => {
  it("uses ID keyset and returns flattened anchor metadata", async () => {
    mocks.findPegawai.mockResolvedValue([
      { ...pegawai, id: "pegawai-2" },
      { ...pegawai, id: "pegawai-3" },
    ]);
    mocks.countPegawai.mockResolvedValue(3);
    const response = await getSnapshot(new NextRequest("http://test/api?afterId=pegawai-1&limit=1"));
    const body = await response.json();

    expect(body.meta).toBeUndefined();
    expect(body).toMatchObject({ success: true, snapshotCursor: "10", nextAfterId: "pegawai-2", hasMore: true });
    expect(body.data).toHaveLength(1);
    expect(mocks.findPegawai).toHaveBeenCalledWith(expect.objectContaining({
      where: { deletedAt: null, id: { gt: "pegawai-1" } },
      orderBy: { id: "asc" }, take: 2,
    }));
  });

  it("keeps legacy page pagination backward compatible", async () => {
    await getSnapshot(new NextRequest("http://test/api?page=2&limit=5"));
    expect(mocks.findPegawai).toHaveBeenCalledWith(expect.objectContaining({
      orderBy: { nip: "asc" }, skip: 5, take: 5,
    }));
  });

  it("rejects a snapshot anchor ahead of the high-water mark", async () => {
    const response = await getSnapshot(new NextRequest("http://test/api?afterId=&snapshotCursor=11"));
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ code: "VALIDATION_ERROR" });
  });
});
