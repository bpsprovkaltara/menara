/**
 * Test route: /api/v1/fungsi-tim dan /api/v1/fungsi-tim/[id] — status,
 * envelope, dan role guard. Pola vi.hoisted + vi.mock persis
 * tests/periode-perencanaan-routes.test.ts.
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
  requireDashboardRead: vi.fn(),
  requireWrite: vi.fn(),
  listExecute: vi.fn(),
  createExecute: vi.fn(),
  updateExecute: vi.fn(),
  deleteExecute: vi.fn(),
}));

vi.mock("@/shared/lib/authz", () => ({
  requireDashboardRead: mocks.requireDashboardRead,
  requireWrite: mocks.requireWrite,
}));

vi.mock("@/application/composition/tim-kerja", () => ({
  resolveListFungsiTimUseCase: () => ({ execute: mocks.listExecute }),
  resolveCreateFungsiTimUseCase: () => ({ execute: mocks.createExecute }),
  resolveUpdateFungsiTimUseCase: () => ({ execute: mocks.updateExecute }),
  resolveDeleteFungsiTimUseCase: () => ({ execute: mocks.deleteExecute }),
}));

import { GET, POST } from "../src/app/api/v1/fungsi-tim/route";
import { PATCH, DELETE } from "../src/app/api/v1/fungsi-tim/[id]/route";

const fungsiJson = {
  id: "fungsi-1",
  kode: "SOSIAL",
  nama: "Tim Sosial",
  deskripsi: null,
  sortOrder: 10,
  createdAt: new Date(),
  updatedAt: new Date(),
  deletedAt: null,
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requireDashboardRead.mockResolvedValue({
    user: { id: "user-1", role: "KEPALA" },
  });
  mocks.requireWrite.mockResolvedValue({
    user: { id: "user-1", role: "ADMIN" },
  });
  mocks.listExecute.mockResolvedValue({
    ok: true,
    value: [{ toJSON: () => fungsiJson }],
  });
  mocks.createExecute.mockResolvedValue({
    ok: true,
    value: { toJSON: () => fungsiJson },
  });
  mocks.updateExecute.mockResolvedValue({
    ok: true,
    value: { toJSON: () => fungsiJson },
  });
  mocks.deleteExecute.mockResolvedValue({ ok: true, value: undefined });
});

describe("GET /api/v1/fungsi-tim", () => {
  it("200 — envelope sukses, KEPALA lulus (dashboard read)", async () => {
    const res = await GET(new NextRequest("http://test/api?v="));
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({
      success: true,
      data: [{ id: "fungsi-1" }],
    });
    expect(mocks.requireDashboardRead).toHaveBeenCalled();
  });

  it("401 — tidak terautentikasi", async () => {
    mocks.requireDashboardRead.mockRejectedValue(new AuthenticationError());
    const res = await GET(new NextRequest("http://test/api"));
    expect(res.status).toBe(401);
  });
});

describe("POST /api/v1/fungsi-tim", () => {
  it("201 — sukses create", async () => {
    const res = await POST(
      new NextRequest("http://test/api", {
        method: "POST",
        body: JSON.stringify({ kode: "SOSIAL", nama: "Tim Sosial" }),
      }),
    );
    expect(res.status).toBe(201);
    expect(mocks.createExecute).toHaveBeenCalledWith({
      kode: "SOSIAL",
      nama: "Tim Sosial",
    });
  });

  it("400 — field tak dikenal ditolak (.strict)", async () => {
    const res = await POST(
      new NextRequest("http://test/api", {
        method: "POST",
        body: JSON.stringify({ kode: "SOSIAL", nama: "X", hax: 1 }),
      }),
    );
    expect(res.status).toBe(400);
    expect(mocks.createExecute).not.toHaveBeenCalled();
  });

  it("403 — PEGAWAI/KEPALA ditolak tulis", async () => {
    mocks.requireWrite.mockRejectedValue(new AuthorizationError());
    const res = await POST(
      new NextRequest("http://test/api", {
        method: "POST",
        body: JSON.stringify({ kode: "SOSIAL", nama: "X" }),
      }),
    );
    expect(res.status).toBe(403);
  });

  it("409 — kode duplikat", async () => {
    mocks.createExecute.mockResolvedValue({
      ok: false,
      error: new ConflictError("Kode sudah dipakai"),
    });
    const res = await POST(
      new NextRequest("http://test/api", {
        method: "POST",
        body: JSON.stringify({ kode: "SOSIAL", nama: "X" }),
      }),
    );
    expect(res.status).toBe(409);
  });
});

describe("PATCH /api/v1/fungsi-tim/[id]", () => {
  it("200 — sukses update", async () => {
    const res = await PATCH(
      new NextRequest("http://test/api", {
        method: "PATCH",
        body: JSON.stringify({ nama: "Tim Sosial Update" }),
      }),
      { params: Promise.resolve({ id: "fungsi-1" }) },
    );
    expect(res.status).toBe(200);
    expect(mocks.updateExecute).toHaveBeenCalledWith({
      id: "fungsi-1",
      nama: "Tim Sosial Update",
      deskripsi: undefined,
      sortOrder: undefined,
    });
  });

  it("404 — tidak ditemukan", async () => {
    mocks.updateExecute.mockResolvedValue({
      ok: false,
      error: new NotFoundError("tidak ada"),
    });
    const res = await PATCH(
      new NextRequest("http://test/api", {
        method: "PATCH",
        body: JSON.stringify({ nama: "X" }),
      }),
      { params: Promise.resolve({ id: "x" }) },
    );
    expect(res.status).toBe(404);
  });
});

describe("DELETE /api/v1/fungsi-tim/[id]", () => {
  it("204 — sukses soft delete", async () => {
    const res = await DELETE(
      new NextRequest("http://test/api", { method: "DELETE" }),
      { params: Promise.resolve({ id: "fungsi-1" }) },
    );
    expect(res.status).toBe(204);
    expect(mocks.deleteExecute).toHaveBeenCalledWith({ id: "fungsi-1" });
  });

  it("409 — masih dipakai tim aktif", async () => {
    mocks.deleteExecute.mockResolvedValue({
      ok: false,
      error: new ConflictError("masih dipakai"),
    });
    const res = await DELETE(
      new NextRequest("http://test/api", { method: "DELETE" }),
      { params: Promise.resolve({ id: "x" }) },
    );
    expect(res.status).toBe(409);
  });
});
