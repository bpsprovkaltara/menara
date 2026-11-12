/**
 * Test route: /api/internal/pegawai — kontrak payload minimized.
 *
 * Yang dijaga: scope `pegawai:read` harus berarti bentuk minimized yang
 * sama di semua endpoint (sync maupun internal). Respons TIDAK boleh
 * memuat `agama`, `tanggalLahir`, `alamatAsal`, `role`, atau
 * `kinaraUserId`. Jalur legacy `X-Internal-Api-Key` diverifikasi dengan
 * middleware NYATA (termasuk perbandingan timing-safe).
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "bun:test";
import { hoisted } from "./helpers/bun-compat";
import { NextRequest } from "next/server";

const mocks = hoisted(() => ({
  requireApiClient: vi.fn(),
  findFirst: vi.fn(),
  findMany: vi.fn(),
}));

vi.mock("@/infrastructure/auth/api-client.middleware", () => ({
  requireApiClient: mocks.requireApiClient,
}));

vi.mock("@/infrastructure/database/prisma/client", () => ({
  prisma: {
    pegawai: {
      findFirst: mocks.findFirst,
      findMany: mocks.findMany,
    },
  },
}));

import { GET } from "../src/app/api/internal/pegawai/route";

const PEGAWAI_ID = "33333333-3333-4333-8333-333333333333";
const UNIT_ID = "11111111-1111-4111-8111-111111111111";

/** Baris fixture yang memenuhi PegawaiSyncSourceRow (soft-deleted = tidak). */
const row = {
  id: PEGAWAI_ID,
  nip: "198001012005011001",
  nipBps: null,
  namaLengkap: "Pegawai Uji",
  email: "uji@example.com",
  nomorHp: null,
  foto: null,
  username: null,
  unitKerjaId: UNIT_ID,
  unitKerja: { id: UNIT_ID, code: "6504", kodeBps: "6504", name: "BPS Kabupaten Nunukan" },
  atasanId: null,
  jabatan: "Statistisi",
  jabatanPenugasan: null,
  jenisJabatan: "FUNGSIONAL" as const,
  jenjangJabatanId: null,
  golongan: "III/d",
  golonganId: null,
  eselon: null,
  status: "AKTIF" as const,
  statusKepegawaian: null,
  tmtCpns: null,
  tmtGolongan: null,
  tmtJabatan: null,
  tanggalMasuk: new Date("2020-01-01T00:00:00.000Z"),
  updatedAt: new Date("2026-01-01T00:00:00.000Z"),
  deletedAt: null,
};

const FORBIDDEN_KEYS = [
  "agama",
  "tanggalLahir",
  "alamatAsal",
  "role",
  "kinaraUserId",
] as const;

function bearerReq(url: string) {
  return new NextRequest(url, {
    method: "GET",
    headers: { Authorization: "Bearer test-key" },
  });
}

function legacyReq(url: string, key: string | null) {
  return new NextRequest(url, {
    method: "GET",
    headers: key ? { "X-Internal-Api-Key": key } : {},
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requireApiClient.mockResolvedValue({
    id: "client-1",
    name: "kinara",
    scopes: ["pegawai:read"],
  });
  process.env.INTERNAL_API_KEY = "kunci-internal-yang-cukup-panjang-1234567890";
});

afterEach(() => {
  delete process.env.INTERNAL_API_KEY;
});

describe("GET /api/internal/pegawai (Bearer + scope pegawai:read)", () => {
  it("200 by nip — payload minimized, tanpa field PII/internal", async () => {
    mocks.findFirst.mockResolvedValue(row);

    const res = await GET(bearerReq(`http://test/api?nip=${row.nip}`));
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(mocks.requireApiClient).toHaveBeenCalledWith(
      expect.anything(),
      "pegawai:read"
    );
    expect(body.data.id).toBe(PEGAWAI_ID);
    for (const key of FORBIDDEN_KEYS) {
      expect(body.data).not.toHaveProperty(key);
    }
  });

  it("200 by ids — setiap item array juga minimized", async () => {
    mocks.findMany.mockResolvedValue([row, { ...row, id: "44444444-4444-4444-8444-444444444444", nip: "198001012005011002" }]);

    const res = await GET(bearerReq(`http://test/api?ids=${PEGAWAI_ID},44444444-4444-4444-8444-444444444444`));
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.total).toBe(2);
    expect(body.data).toHaveLength(2);
    for (const item of body.data) {
      for (const key of FORBIDDEN_KEYS) {
        expect(item).not.toHaveProperty(key);
      }
    }
  });

  it("404 by nip — pegawai tidak ditemukan", async () => {
    mocks.findFirst.mockResolvedValue(null);

    const res = await GET(bearerReq("http://test/api?nip=000"));

    expect(res.status).toBe(404);
  });
});

describe("GET /api/internal/pegawai (legacy X-Internal-Api-Key)", () => {
  it("200 — kunci benar", async () => {
    mocks.findFirst.mockResolvedValue(row);

    const res = await GET(legacyReq(`http://test/api?nip=${row.nip}`, process.env.INTERNAL_API_KEY!));
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.data.nip).toBe(row.nip);
    for (const key of FORBIDDEN_KEYS) {
      expect(body.data).not.toHaveProperty(key);
    }
  });

  it("401 — kunci salah, panjang sama (cabang timing-safe tidak bocor panjang)", async () => {
    const wrongSameLength = "kunci-internal-yang-cukup-panjang-1234567891";
    expect(wrongSameLength).toHaveLength(process.env.INTERNAL_API_KEY!.length);

    const res = await GET(legacyReq(`http://test/api?nip=${row.nip}`, wrongSameLength));

    expect(res.status).toBe(401);
    expect(mocks.findFirst).not.toHaveBeenCalled();
  });

  it("401 — kunci salah, panjang beda (tidak throw)", async () => {
    const res = await GET(legacyReq(`http://test/api?nip=${row.nip}`, "pendek"));

    expect(res.status).toBe(401);
    expect(mocks.findFirst).not.toHaveBeenCalled();
  });

  it("401 — tanpa header auth sama sekali", async () => {
    const res = await GET(legacyReq(`http://test/api?nip=${row.nip}`, null));

    expect(res.status).toBe(401);
    expect(mocks.findFirst).not.toHaveBeenCalled();
  });
});

describe("GET /api/internal/pegawai (validasi query)", () => {
  it("400 — tanpa parameter nip/ids", async () => {
    const res = await GET(bearerReq("http://test/api"));

    expect(res.status).toBe(400);
  });

  it("400 — ids kosong setelah trim", async () => {
    const res = await GET(bearerReq("http://test/api?ids=,,"));
    expect(res.status).toBe(400);
  });
});
