/**
 * Test route: /api/v1/periode-perencanaan/[id] dan .../finalisasi — status,
 * envelope, dan role guard.
 */

import { beforeEach, describe, expect, it, vi } from "bun:test";
import { hoisted } from "./helpers/bun-compat";
import { NextRequest } from "next/server";
import {
  AuthenticationError,
  AuthorizationError,
  ConflictError,
  NotFoundError,
} from "../src/core/errors/domain-error";

const mocks = hoisted(() => ({
  requireRole: vi.fn(),
  requireWrite: vi.fn(),
  findExecute: vi.fn(),
  finalisasiExecute: vi.fn(),
}));

vi.mock("@/shared/lib/authz", () => ({
  requireRole: mocks.requireRole,
  requireWrite: mocks.requireWrite,
}));

vi.mock("@/application/composition/periode-perencanaan", () => ({
  resolveFindPeriodePerencanaanUseCase: () => ({ execute: mocks.findExecute }),
  resolveFinalisasiPeriodePerencanaanUseCase: () => ({ execute: mocks.finalisasiExecute }),
}));

import { GET } from "../src/app/api/v1/periode-perencanaan/[id]/route";
import { POST } from "../src/app/api/v1/periode-perencanaan/[id]/finalisasi/route";

const periodeJson = {
  id: "periode-1",
  tahun: 2026,
  semester: 1,
  tanggalMulai: new Date(),
  tanggalSelesai: new Date(),
  finalisasiPada: null,
  finalisasiOlehId: null,
  createdAt: new Date(),
  updatedAt: new Date(),
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requireRole.mockResolvedValue({ user: { id: "user-1", role: "ADMIN" } });
  mocks.requireWrite.mockResolvedValue({ user: { id: "user-1", role: "ADMIN" } });
  mocks.findExecute.mockResolvedValue({ ok: true, value: { toJSON: () => periodeJson } });
  mocks.finalisasiExecute.mockResolvedValue({
    ok: true,
    value: { toJSON: () => ({ ...periodeJson, finalisasiPada: new Date(), finalisasiOlehId: "user-1" }) },
  });
});

describe("GET /api/v1/periode-perencanaan/[id]", () => {
  it("200 — envelope sukses", async () => {
    const res = await GET(new NextRequest("http://test/api"), {
      params: Promise.resolve({ id: "periode-1" }),
    });
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ success: true, data: { id: "periode-1" } });
  });

  it("404 — tidak ditemukan", async () => {
    mocks.findExecute.mockResolvedValue({ ok: false, error: new NotFoundError() });
    const res = await GET(new NextRequest("http://test/api"), {
      params: Promise.resolve({ id: "missing" }),
    });
    expect(res.status).toBe(404);
  });

  it("401 — tidak terautentikasi", async () => {
    mocks.requireRole.mockRejectedValue(new AuthenticationError());
    const res = await GET(new NextRequest("http://test/api"), {
      params: Promise.resolve({ id: "periode-1" }),
    });
    expect(res.status).toBe(401);
  });
});

describe("POST /api/v1/periode-perencanaan/[id]/finalisasi", () => {
  it("200 — envelope sukses", async () => {
    const res = await POST(new NextRequest("http://test/api", { method: "POST" }), {
      params: Promise.resolve({ id: "periode-1" }),
    });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(mocks.finalisasiExecute).toHaveBeenCalledWith({
      periodeId: "periode-1",
      olehId: "user-1",
    });
  });

  it("403 — bukan ADMIN/SUPER_ADMIN", async () => {
    mocks.requireWrite.mockRejectedValue(new AuthorizationError());
    const res = await POST(new NextRequest("http://test/api", { method: "POST" }), {
      params: Promise.resolve({ id: "periode-1" }),
    });
    expect(res.status).toBe(403);
  });

  it("409 — sudah difinalisasi atau bukan periode aktif", async () => {
    mocks.finalisasiExecute.mockResolvedValue({
      ok: false,
      error: new ConflictError("Periode ini sudah difinalisasi."),
    });
    const res = await POST(new NextRequest("http://test/api", { method: "POST" }), {
      params: Promise.resolve({ id: "periode-1" }),
    });
    expect(res.status).toBe(409);
    expect((await res.json()).code).toBe("CONFLICT");
  });
});
