/**
 * Test route: /api/v1/jabatan-penugasan dan /api/v1/jabatan-penugasan/[id] —
 * status, envelope, dan role guard. Pola vi.hoisted + vi.mock persis
 * tests/fungsi-tim-routes.test.ts.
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

vi.mock("@/application/composition/jabatan-penugasan", () => ({
  resolveListJabatanPenugasanUseCase: () => ({ execute: mocks.listExecute }),
  resolveCreateJabatanPenugasanUseCase: () => ({ execute: mocks.createExecute }),
  resolveUpdateJabatanPenugasanUseCase: () => ({ execute: mocks.updateExecute }),
  resolveDeleteJabatanPenugasanUseCase: () => ({ execute: mocks.deleteExecute }),
}));

import { GET, POST } from "../src/app/api/v1/jabatan-penugasan/route";
import { PATCH, DELETE } from "../src/app/api/v1/jabatan-penugasan/[id]/route";

const jabatanJson = {
  id: "jp-1",
  kode: "KETUA",
  nama: "Ketua Tim",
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
    value: [{ toJSON: () => jabatanJson }],
  });
  mocks.createExecute.mockResolvedValue({
    ok: true,
    value: { toJSON: () => jabatanJson },
  });
  mocks.updateExecute.mockResolvedValue({
    ok: true,
    value: { toJSON: () => jabatanJson },
  });
  mocks.deleteExecute.mockResolvedValue({ ok: true, value: undefined });
});

describe("GET /api/v1/jabatan-penugasan", () => {
  it("200 — envelope sukses, KEPALA lulus (dashboard read)", async () => {
    const res = await GET(new NextRequest("http://test/api?v="));
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({
      success: true,
      data: [{ id: "jp-1" }],
    });
    expect(mocks.requireDashboardRead).toHaveBeenCalled();
  });

  it("401 — tidak terautentikasi", async () => {
    mocks.requireDashboardRead.mockRejectedValue(new AuthenticationError());
    const res = await GET(new NextRequest("http://test/api"));
    expect(res.status).toBe(401);
  });
});

describe("POST /api/v1/jabatan-penugasan", () => {
  it("201 — sukses create", async () => {
    const res = await POST(
      new NextRequest("http://test/api", {
        method: "POST",
        body: JSON.stringify({ kode: "KETUA", nama: "Ketua Tim" }),
      }),
    );
    expect(res.status).toBe(201);
    expect(mocks.createExecute).toHaveBeenCalledWith({
      kode: "KETUA",
      nama: "Ketua Tim",
    });
  });

  it("400 — field tak dikenal ditolak (.strict)", async () => {
    const res = await POST(
      new NextRequest("http://test/api", {
        method: "POST",
        body: JSON.stringify({ kode: "KETUA", nama: "X", hax: 1 }),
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
        body: JSON.stringify({ kode: "KETUA", nama: "X" }),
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
        body: JSON.stringify({ kode: "KETUA", nama: "X" }),
      }),
    );
    expect(res.status).toBe(409);
  });
});

describe("PATCH /api/v1/jabatan-penugasan/[id]", () => {
  it("200 — sukses update", async () => {
    const res = await PATCH(
      new NextRequest("http://test/api", {
        method: "PATCH",
        body: JSON.stringify({ nama: "Ketua Tim Update" }),
      }),
      { params: Promise.resolve({ id: "jp-1" }) },
    );
    expect(res.status).toBe(200);
    expect(mocks.updateExecute).toHaveBeenCalledWith({
      id: "jp-1",
      nama: "Ketua Tim Update",
      deskripsi: undefined,
      sortOrder: undefined,
    });
  });

  it("400 — kode tidak dapat diubah (.strict)", async () => {
    const res = await PATCH(
      new NextRequest("http://test/api", {
        method: "PATCH",
        body: JSON.stringify({ kode: "ANGGOTA", nama: "X" }),
      }),
      { params: Promise.resolve({ id: "jp-1" }) },
    );
    expect(res.status).toBe(400);
    expect(mocks.updateExecute).not.toHaveBeenCalled();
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

describe("DELETE /api/v1/jabatan-penugasan/[id]", () => {
  it("204 — sukses soft delete", async () => {
    const res = await DELETE(
      new NextRequest("http://test/api", { method: "DELETE" }),
      { params: Promise.resolve({ id: "jp-1" }) },
    );
    expect(res.status).toBe(204);
    expect(mocks.deleteExecute).toHaveBeenCalledWith({ id: "jp-1" });
  });

  it("409 — masih dipakai slot tim aktif", async () => {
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
