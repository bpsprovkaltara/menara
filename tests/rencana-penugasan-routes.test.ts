/**
 * Test route: /api/v1/rencana-penugasan — status, envelope, typed error, dan
 * wiring scope KEPALA (aturan satu ujung diteruskan sebagai `satkerIds`).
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
  requireScoped: vi.fn(),
  listExecute: vi.fn(),
  createExecute: vi.fn(),
  updateExecute: vi.fn(),
  deleteExecute: vi.fn(),
}));

vi.mock("@/shared/lib/authz", () => ({
  requireRole: mocks.requireRole,
  requireWrite: mocks.requireWrite,
  requireScoped: mocks.requireScoped,
}));

/** Bentuk balikan `requireScoped` untuk sesi ADMIN tak terbatas. */
const scopedAdmin = (scope: string[] | null = null) => ({
  session: { user: { id: "user-1", role: "ADMIN" } },
  scope,
});

vi.mock("@/application/composition/rencana-penugasan", () => ({
  resolveListRencanaPenugasanUseCase: () => ({ execute: mocks.listExecute }),
  resolveCreateRencanaPenugasanUseCase: () => ({ execute: mocks.createExecute }),
  resolveUpdateRencanaPenugasanUseCase: () => ({ execute: mocks.updateExecute }),
  resolveDeleteRencanaPenugasanUseCase: () => ({ execute: mocks.deleteExecute }),
}));

import { GET, POST } from "../src/app/api/v1/rencana-penugasan/route";
import { PATCH, DELETE } from "../src/app/api/v1/rencana-penugasan/[id]/route";

const rencanaJson = {
  id: "rp-1",
  tahun: 2026,
  jenis: "PROMOSI",
  pegawaiId: "peg-1",
  formasiJabatanId: "formasi-1",
  tanggalEfektif: null,
  jumlah: 1,
  catatan: null,
  createdById: "user-1",
  createdAt: new Date(),
  updatedAt: new Date(),
  deletedAt: null,
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requireRole.mockResolvedValue({ user: { id: "user-1", role: "ADMIN" } });
  mocks.requireWrite.mockResolvedValue({ user: { id: "user-1", role: "ADMIN" } });
  mocks.requireScoped.mockResolvedValue(scopedAdmin(null));
  mocks.listExecute.mockResolvedValue({ ok: true, value: { data: [{ toJSON: () => rencanaJson }], total: 1 } });
  mocks.createExecute.mockResolvedValue({ ok: true, value: { toJSON: () => rencanaJson } });
  mocks.updateExecute.mockResolvedValue({ ok: true, value: { toJSON: () => rencanaJson } });
  mocks.deleteExecute.mockResolvedValue({ ok: true, value: undefined });
});

describe("GET /api/v1/rencana-penugasan", () => {
  it("200 — envelope sukses berisi data + total", async () => {
    const res = await GET(new NextRequest("http://test/api"));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toMatchObject({ success: true, total: 1 });
    expect(body.data).toHaveLength(1);
  });

  it("meneruskan scope KEPALA sebagai satkerIds ke use case", async () => {
    mocks.requireScoped.mockResolvedValue(scopedAdmin(["unit-a"]));
    await GET(new NextRequest("http://test/api"));
    expect(mocks.listExecute).toHaveBeenCalledWith(
      expect.objectContaining({ satkerIds: ["unit-a"] })
    );
  });

  it("tidak menyertakan satkerIds saat scope null (SUPER_ADMIN/ADMIN)", async () => {
    await GET(new NextRequest("http://test/api"));
    const arg = mocks.listExecute.mock.calls[0][0];
    expect(arg.satkerIds).toBeUndefined();
  });

  it("400 — query tidak valid", async () => {
    // `tahun` sengaja dihapus dari schema list (ADR 2026-08-23) — pakai
    // `periodeId` tidak valid untuk contoh query yang gagal Zod.
    const res = await GET(new NextRequest("http://test/api?periodeId=not-a-uuid"));
    expect(res.status).toBe(400);
    expect((await res.json()).code).toBe("VALIDATION_ERROR");
  });

  it("401 — guard melempar AuthenticationError", async () => {
    mocks.requireScoped.mockRejectedValue(new AuthenticationError());
    const res = await GET(new NextRequest("http://test/api"));
    expect(res.status).toBe(401);
  });

  it("403 — guard melempar AuthorizationError", async () => {
    mocks.requireScoped.mockRejectedValue(new AuthorizationError());
    const res = await GET(new NextRequest("http://test/api"));
    expect(res.status).toBe(403);
  });
});

describe("POST /api/v1/rencana-penugasan", () => {
  const validBody = {
    periodeId: "33333333-3333-4333-8333-333333333333",
    jenis: "PROMOSI",
    pegawaiId: "11111111-1111-4111-8111-111111111111",
    formasiJabatanId: "22222222-2222-4222-8222-222222222222",
  };

  it("201 — envelope sukses", async () => {
    const res = await POST(
      new NextRequest("http://test/api", { method: "POST", body: JSON.stringify(validBody) })
    );
    expect(res.status).toBe(201);
    expect(await res.json()).toMatchObject({ success: true, data: { id: "rp-1" } });
    expect(mocks.createExecute).toHaveBeenCalledWith(
      expect.objectContaining({ ...validBody, createdById: "user-1" })
    );
  });

  it("400 — body tidak valid", async () => {
    const res = await POST(
      new NextRequest("http://test/api", { method: "POST", body: JSON.stringify({}) })
    );
    expect(res.status).toBe(400);
  });

  it("403 — bukan ADMIN/SUPER_ADMIN", async () => {
    mocks.requireWrite.mockRejectedValue(new AuthorizationError());
    const res = await POST(
      new NextRequest("http://test/api", { method: "POST", body: JSON.stringify(validBody) })
    );
    expect(res.status).toBe(403);
  });

  it("typed error dari use case (mis. NOT_FOUND) dipetakan ke 404", async () => {
    mocks.createExecute.mockResolvedValue({ ok: false, error: new NotFoundError("Formasi tidak ditemukan.") });
    const res = await POST(
      new NextRequest("http://test/api", { method: "POST", body: JSON.stringify(validBody) })
    );
    expect(res.status).toBe(404);
    expect((await res.json()).code).toBe("NOT_FOUND");
  });

  it("409 — periode sudah difinalisasi atau bukan periode aktif", async () => {
    mocks.createExecute.mockResolvedValue({
      ok: false,
      error: new ConflictError("Rencana hanya bisa dibuat di periode aktif."),
    });
    const res = await POST(
      new NextRequest("http://test/api", { method: "POST", body: JSON.stringify(validBody) })
    );
    expect(res.status).toBe(409);
    expect((await res.json()).code).toBe("CONFLICT");
  });
});

describe("PATCH /api/v1/rencana-penugasan/[id]", () => {
  it("200 — envelope sukses", async () => {
    const res = await PATCH(
      new NextRequest("http://test/api", { method: "PATCH", body: JSON.stringify({ catatan: "revisi" }) }),
      { params: Promise.resolve({ id: "rp-1" }) }
    );
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ success: true, data: { id: "rp-1" } });
  });

  it("404 — tidak ditemukan", async () => {
    mocks.updateExecute.mockResolvedValue({ ok: false, error: new NotFoundError() });
    const res = await PATCH(
      new NextRequest("http://test/api", { method: "PATCH", body: JSON.stringify({ catatan: "x" }) }),
      { params: Promise.resolve({ id: "missing" }) }
    );
    expect(res.status).toBe(404);
  });
});

describe("DELETE /api/v1/rencana-penugasan/[id]", () => {
  it("204 — sukses", async () => {
    const res = await DELETE(new NextRequest("http://test/api", { method: "DELETE" }), {
      params: Promise.resolve({ id: "rp-1" }),
    });
    expect(res.status).toBe(204);
  });

  it("401 — tidak terautentikasi", async () => {
    mocks.requireWrite.mockRejectedValue(new AuthenticationError());
    const res = await DELETE(new NextRequest("http://test/api", { method: "DELETE" }), {
      params: Promise.resolve({ id: "rp-1" }),
    });
    expect(res.status).toBe(401);
  });
});
