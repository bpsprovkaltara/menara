/**
 * Test route: /api/v1/pegawai (list+create) dan /api/v1/pegawai/[id]
 * (get+patch+delete) — kontrak auth, validasi Zod, dan mapping error/sukses.
 *
 * Pola mengikuti tests/unit-kerja-kepala-routes.test.ts: vi.hoisted +
 * vi.mock authz & composition, lalu invoke handler dgn NextRequest.
 */

import { beforeEach, describe, expect, it, vi } from "bun:test";
import { hoisted } from "./helpers/bun-compat";
import { NextRequest } from "next/server";
import { ConflictError, NotFoundError } from "../src/core/errors/domain-error";
import { AppRole } from "@/generated/prisma/client";

const mocks = hoisted(() => ({
  requireRole: vi.fn(),
  requireWrite: vi.fn(),
  listExecute: vi.fn(),
  createExecute: vi.fn(),
  getExecute: vi.fn(),
  updateExecute: vi.fn(),
  deleteExecute: vi.fn(),
}));

vi.mock("@/shared/lib/authz", () => ({
  requireRole: mocks.requireRole,
  requireWrite: mocks.requireWrite,
}));

vi.mock("@/application/composition/pegawai", () => ({
  resolveListPegawaiUseCase: () => ({ execute: mocks.listExecute }),
  resolveCreatePegawaiUseCase: () => ({ execute: mocks.createExecute }),
  resolveGetPegawaiUseCase: () => ({ execute: mocks.getExecute }),
  resolveUpdatePegawaiUseCase: () => ({ execute: mocks.updateExecute }),
  resolveDeletePegawaiUseCase: () => ({ execute: mocks.deleteExecute }),
}));

import { GET as LIST_GET, POST as LIST_POST } from "../src/app/api/v1/pegawai/route";
import { GET as ID_GET, PATCH as ID_PATCH, DELETE as ID_DELETE } from "../src/app/api/v1/pegawai/[id]/route";

const PEGAWAI_ID = "33333333-3333-4333-8333-333333333333";
const UNIT_ID = "11111111-1111-4111-8111-111111111111";

const pegawaiJson = {
  id: PEGAWAI_ID,
  nip: "198001012005011001",
  namaLengkap: "Pegawai Uji",
  email: "uji@example.test",
  unitKerjaId: UNIT_ID,
  jabatan: "Statistisi",
  jenisJabatan: "FUNGSIONAL",
  golongan: "III/a",
  role: "PEGAWAI",
  status: "AKTIF",
};

const pegawaiValue = { toJSON: () => pegawaiJson };
const session = { user: { id: "user-1", role: AppRole.ADMIN } };
const params = { params: Promise.resolve({ id: PEGAWAI_ID }) };

function req(url: string, opts: { method?: string; body?: unknown } = {}) {
  return new NextRequest(url, {
    method: opts.method ?? "GET",
    ...(opts.body !== undefined
      ? { body: JSON.stringify(opts.body), headers: { "Content-Type": "application/json" } }
      : {}),
  });
}

const validCreateBody = {
  unitKerjaId: UNIT_ID,
  nip: "198001012005011001",
  namaLengkap: "Pegawai Uji",
  email: "uji@example.test",
  jabatan: "Statistisi",
  jenisJabatan: "FUNGSIONAL",
  golongan: "III/a",
  tanggalMasuk: "2020-01-01",
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requireRole.mockResolvedValue(session);
  mocks.requireWrite.mockResolvedValue(session);
});

describe("GET /api/v1/pegawai", () => {
  it("200 — requireRole([SUPER_ADMIN,ADMIN]); sukses → {data,total}", async () => {
    mocks.listExecute.mockResolvedValue({ ok: true, value: { data: [pegawaiValue], total: 1 } });
    const res = await LIST_GET(req("http://test/api/pegawai"));
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(mocks.requireRole).toHaveBeenCalledWith([AppRole.SUPER_ADMIN, AppRole.ADMIN]);
    expect(body.data).toHaveLength(1);
    expect(body.total).toBe(1);
  });

  it("400 — query invalid (unitKerjaja bukan UUID), use case tidak dipanggil", async () => {
    const res = await LIST_GET(req("http://test/api/pegawai?unitKerjaId=bukan-uuid"));
    expect(res.status).toBe(400);
    expect(mocks.listExecute).not.toHaveBeenCalled();
  });
});

describe("POST /api/v1/pegawai", () => {
  it("201 — requireWrite; body valid → created toJSON", async () => {
    mocks.createExecute.mockResolvedValue({ ok: true, value: pegawaiValue });
    const res = await LIST_POST(req("http://test/api/pegawai", { method: "POST", body: validCreateBody }));
    const body = await res.json();
    expect(res.status).toBe(201);
    expect(mocks.requireWrite).toHaveBeenCalled();
    expect(body.data.id).toBe(PEGAWAI_ID);
    // Aktor diteruskan untuk audit akun otomatis.
    expect(mocks.createExecute).toHaveBeenCalledWith(expect.objectContaining({ nip: validCreateBody.nip }), "user-1");
  });

  it("400 — body invalid (nip kosong), use case tidak dipanggil", async () => {
    const res = await LIST_POST(
      req("http://test/api/pegawai", { method: "POST", body: { ...validCreateBody, nip: "" } })
    );
    expect(res.status).toBe(400);
    expect(mocks.createExecute).not.toHaveBeenCalled();
  });

  it("409 — use case err ConflictError (duplikat NIP)", async () => {
    mocks.createExecute.mockResolvedValue({
      ok: false,
      error: new ConflictError("Pegawai dengan NIP sudah terdaftar"),
    });
    const res = await LIST_POST(req("http://test/api/pegawai", { method: "POST", body: validCreateBody }));
    expect(res.status).toBe(409);
  });
});

describe("GET /api/v1/pegawai/[id]", () => {
  it("200 — requireRole([SUPER_ADMIN,ADMIN]); ditemukan", async () => {
    mocks.getExecute.mockResolvedValue({ ok: true, value: pegawaiValue });
    const res = await ID_GET(req("http://test/api/pegawai/" + PEGAWAI_ID), params);
    expect(res.status).toBe(200);
    expect(mocks.requireRole).toHaveBeenCalledWith([AppRole.SUPER_ADMIN, AppRole.ADMIN]);
  });

  it("404 — use case err NotFoundError", async () => {
    mocks.getExecute.mockResolvedValue({ ok: false, error: new NotFoundError("tidak ditemukan") });
    const res = await ID_GET(req("http://test/api/pegawai/" + PEGAWAI_ID), params);
    expect(res.status).toBe(404);
  });
});

describe("PATCH /api/v1/pegawai/[id]", () => {
  it("200 — requireWrite; body valid → updated toJSON", async () => {
    mocks.updateExecute.mockResolvedValue({ ok: true, value: pegawaiValue });
    const res = await ID_PATCH(
      req("http://test/api/pegawai/" + PEGAWAI_ID, { method: "PATCH", body: { namaLengkap: "Update" } }),
      params
    );
    expect(res.status).toBe(200);
    expect(mocks.requireWrite).toHaveBeenCalled();
    expect(mocks.updateExecute).toHaveBeenCalledWith(PEGAWAI_ID, { namaLengkap: "Update" }, "user-1");
  });

  it("400 — body invalid (unitKerjaId bukan UUID), use case tidak dipanggil", async () => {
    const res = await ID_PATCH(
      req("http://test/api/pegawai/" + PEGAWAI_ID, { method: "PATCH", body: { unitKerjaId: "bukan-uuid" } }),
      params
    );
    expect(res.status).toBe(400);
    expect(mocks.updateExecute).not.toHaveBeenCalled();
  });
});

describe("DELETE /api/v1/pegawai/[id]", () => {
  it("204 — requireRole([SUPER_ADMIN,ADMIN]); sukses no content", async () => {
    mocks.deleteExecute.mockResolvedValue({ ok: true, value: undefined });
    const res = await ID_DELETE(req("http://test/api/pegawai/" + PEGAWAI_ID), params);
    expect(res.status).toBe(204);
    expect(mocks.requireRole).toHaveBeenCalledWith([AppRole.SUPER_ADMIN, AppRole.ADMIN]);
    expect(mocks.deleteExecute).toHaveBeenCalledWith(PEGAWAI_ID);
  });
});
