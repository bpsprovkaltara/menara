/**
 * Test route: /api/v1/tim-kerja/* — status, envelope, role guard, dan scope
 * KEPALA. Pola vi.hoisted + vi.mock persis tests/periode-perencanaan-routes.
 */

import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import {
  AuthenticationError,
  AuthorizationError,
  ConflictError,
  NotFoundError,
  ValidationError,
} from "../src/core/errors/domain-error";

const mocks = vi.hoisted(() => ({
  requireDashboardRead: vi.fn(),
  requireWrite: vi.fn(),
  resolveUnitScopeForSession: vi.fn(),
  listExecute: vi.fn(),
  getExecute: vi.fn(),
  createExecute: vi.fn(),
  updateExecute: vi.fn(),
  deleteExecute: vi.fn(),
  tambahExecute: vi.fn(),
  ubahPeranExecute: vi.fn(),
  keluarkanExecute: vi.fn(),
}));

vi.mock("@/shared/lib/authz", () => ({
  requireDashboardRead: mocks.requireDashboardRead,
  requireWrite: mocks.requireWrite,
  resolveUnitScopeForSession: mocks.resolveUnitScopeForSession,
}));

vi.mock("@/application/composition/tim-kerja", () => ({
  resolveListTimKerjaUseCase: () => ({ execute: mocks.listExecute }),
  resolveGetTimKerjaUseCase: () => ({ execute: mocks.getExecute }),
  resolveCreateTimKerjaUseCase: () => ({ execute: mocks.createExecute }),
  resolveUpdateTimKerjaUseCase: () => ({ execute: mocks.updateExecute }),
  resolveDeleteTimKerjaUseCase: () => ({ execute: mocks.deleteExecute }),
  resolveTambahkanAnggotaTimUseCase: () => ({ execute: mocks.tambahExecute }),
  resolveUbahPeranAnggotaUseCase: () => ({ execute: mocks.ubahPeranExecute }),
  resolveKeluarkanPegawaiDariTimUseCase: () => ({ execute: mocks.keluarkanExecute }),
}));

import { GET as LIST_GET, POST as TIM_POST } from "../src/app/api/v1/tim-kerja/route";
import { GET as DETAIL_GET, PATCH as TIM_PATCH, DELETE as TIM_DELETE } from "../src/app/api/v1/tim-kerja/[id]/route";
import { POST as ANGGOTA_POST } from "../src/app/api/v1/tim-kerja/[id]/anggota/route";
import { PATCH as ANGGOTA_PATCH, DELETE as ANGGOTA_DELETE } from "../src/app/api/v1/tim-kerja/[id]/anggota/[keanggotaanId]/route";

const timJson = {
  id: "tim-1", unitKerjaId: "unit-bulungan", fungsiTimId: "fungsi-1",
  nama: "Tim Sosial", deskripsi: null, kodeEksternal: null,
  createdAt: new Date(), updatedAt: new Date(), deletedAt: null,
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requireDashboardRead.mockResolvedValue({ user: { id: "user-1", role: "ADMIN" } });
  mocks.requireWrite.mockResolvedValue({ user: { id: "user-1", role: "ADMIN" } });
  mocks.resolveUnitScopeForSession.mockResolvedValue(null);
  mocks.listExecute.mockResolvedValue({ ok: true, value: { rows: [{ tim: { toJSON: () => timJson }, ringkasan: { ketua: null, anggota: { total: 0, primary: 0, secondary: 0 } } }], total: 1 } });
  mocks.getExecute.mockResolvedValue({ ok: true, value: { tim: { toJSON: () => timJson }, anggota: [] } });
  mocks.createExecute.mockResolvedValue({ ok: true, value: { toJSON: () => timJson } });
  mocks.updateExecute.mockResolvedValue({ ok: true, value: { toJSON: () => timJson } });
  mocks.deleteExecute.mockResolvedValue({ ok: true, value: undefined });
  mocks.tambahExecute.mockResolvedValue({ ok: true, value: { toJSON: () => ({ id: "k-1" }) } });
  mocks.ubahPeranExecute.mockResolvedValue({ ok: true, value: { toJSON: () => ({ id: "k-1" }) } });
  mocks.keluarkanExecute.mockResolvedValue({ ok: true, value: undefined });
});

const PEGAWAI_UUID = "00000000-0000-0000-0000-000000000000";

describe("GET /api/v1/tim-kerja", () => {
  it("200 — envelope sukses + ringkasan", async () => {
    const res = await LIST_GET(new NextRequest("http://test/api?page=1"));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.data[0]).toMatchObject({ id: "tim-1", ringkasan: { anggota: { total: 0 } } });
    expect(body.total).toBe(1);
  });

  it("meneruskan unitKerjaIds null → undefined ke use case (ADMIN tak scoped)", async () => {
    mocks.resolveUnitScopeForSession.mockResolvedValue(null);
    await LIST_GET(new NextRequest("http://test/api"));
    expect(mocks.listExecute).toHaveBeenCalledWith(
      expect.objectContaining({ unitKerjaIds: undefined }),
    );
  });

  it("403 — PEGAWA/KEPALA ditolak tulis pada POST", async () => {
    mocks.requireWrite.mockRejectedValue(new AuthorizationError());
    const res = await TIM_POST(
      new NextRequest("http://test/api", { method: "POST", body: JSON.stringify({ unitKerjaId: "u", fungsiTimId: "f" }) }),
    );
    expect(res.status).toBe(403);
  });

  it("400 — body tak dikenal ditolak (.strict)", async () => {
    const res = await TIM_POST(
      new NextRequest("http://test/api", { method: "POST", body: JSON.stringify({ unitKerjaId: "u", fungsiTimId: "f", hax: 1 }) }),
    );
    expect(res.status).toBe(400);
  });
});

describe("POST /api/v1/tim-kerja/[id]/anggota", () => {
  it("400 — jenis tak dikenal ditolak", async () => {
    const res = await ANGGOTA_POST(
      new NextRequest("http://test/api", { method: "POST", body: JSON.stringify({ pegawaiId: PEGAWAI_UUID, peran: "ANGGOTA", jenis: "TERSIER", tanggalEfektif: "2026-02-01" }) }),
      { params: Promise.resolve({ id: "tim-1" }) },
    );
    expect(res.status).toBe(400);
  });

  it("201 — sukses tambah anggota, actorId dari session", async () => {
    const res = await ANGGOTA_POST(
      new NextRequest("http://test/api", { method: "POST", body: JSON.stringify({ pegawaiId: PEGAWAI_UUID, peran: "ANGGOTA", jenis: "PRIMARY", tanggalEfektif: "2026-02-01" }) }),
      { params: Promise.resolve({ id: "tim-1" }) },
    );
    expect(res.status).toBe(201);
    expect(mocks.tambahExecute).toHaveBeenCalledWith(
      expect.objectContaining({ timKerjaId: "tim-1", actorId: "user-1" }),
    );
  });

  it("409 — pegawai sudah anggota / ketua ganda / pindah mundur", async () => {
    mocks.tambahExecute.mockResolvedValue({ ok: false, error: new ConflictError("sudah anggota") });
    const res = await ANGGOTA_POST(
      new NextRequest("http://test/api", { method: "POST", body: JSON.stringify({ pegawaiId: PEGAWAI_UUID, peran: "ANGGOTA", tanggalEfektif: "2026-02-01" }) }),
      { params: Promise.resolve({ id: "tim-1" }) },
    );
    expect(res.status).toBe(409);
  });

  it("400 — KETUA dengan SECONDARY → ValidationError", async () => {
    mocks.tambahExecute.mockResolvedValue({ ok: false, error: new ValidationError("harus utama") });
    const res = await ANGGOTA_POST(
      new NextRequest("http://test/api", { method: "POST", body: JSON.stringify({ pegawaiId: PEGAWAI_UUID, peran: "KETUA", jenis: "SECONDARY", tanggalEfektif: "2026-02-01" }) }),
      { params: Promise.resolve({ id: "tim-1" }) },
    );
    expect(res.status).toBe(400);
  });
});

describe("PATCH /api/v1/tim-kerja/[id]", () => {
  it("200 — sukses ubah nama/deskripsi", async () => {
    const res = await TIM_PATCH(
      new NextRequest("http://test/api", { method: "PATCH", body: JSON.stringify({ nama: "Tim Sosial Baru" }) }),
      { params: Promise.resolve({ id: "tim-1" }) },
    );
    expect(res.status).toBe(200);
    expect(mocks.updateExecute).toHaveBeenCalledWith(
      expect.objectContaining({ id: "tim-1", nama: "Tim Sosial Baru" }),
    );
  });

  it("400 — body tak dikenal ditolak (.strict), unitKerjaId tidak bisa diubah", async () => {
    const res = await TIM_PATCH(
      new NextRequest("http://test/api", { method: "PATCH", body: JSON.stringify({ unitKerjaId: "u-lain" }) }),
      { params: Promise.resolve({ id: "tim-1" }) },
    );
    expect(res.status).toBe(400);
  });

  it("403 — PEGAWAI/KEPALA ditolak tulis pada PATCH", async () => {
    mocks.requireWrite.mockRejectedValue(new AuthorizationError());
    const res = await TIM_PATCH(
      new NextRequest("http://test/api", { method: "PATCH", body: JSON.stringify({ nama: "x" }) }),
      { params: Promise.resolve({ id: "tim-1" }) },
    );
    expect(res.status).toBe(403);
  });

  it("404 — tim tidak ditemukan", async () => {
    mocks.updateExecute.mockResolvedValue({ ok: false, error: new NotFoundError("tidak ada") });
    const res = await TIM_PATCH(
      new NextRequest("http://test/api", { method: "PATCH", body: JSON.stringify({ nama: "x" }) }),
      { params: Promise.resolve({ id: "x" }) },
    );
    expect(res.status).toBe(404);
  });
});

describe("DELETE /api/v1/tim-kerja/[id]", () => {
  it("409 — tim masih punya anggota aktif", async () => {
    mocks.deleteExecute.mockResolvedValue({ ok: false, error: new ConflictError("ada anggota") });
    const res = await TIM_DELETE(
      new NextRequest("http://test/api", { method: "DELETE" }),
      { params: Promise.resolve({ id: "tim-1" }) },
    );
    expect(res.status).toBe(409);
  });
});

describe("PATCH/DELETE anggota", () => {
  it("PATCH — ubah peran sukses", async () => {
    const res = await ANGGOTA_PATCH(
      new NextRequest("http://test/api", { method: "PATCH", body: JSON.stringify({ peran: "KETUA", tanggalEfektif: "2026-02-01" }) }),
      { params: Promise.resolve({ id: "tim-1", keanggotaanId: "k-1" }) },
    );
    expect(res.status).toBe(200);
    expect(mocks.ubahPeranExecute).toHaveBeenCalledWith(
      expect.objectContaining({ keanggotaanId: "k-1", timKerjaId: "tim-1", peranBaru: "KETUA" }),
    );
  });

  it("DELETE — keluarkan sukses (body tanggalEfektif)", async () => {
    const res = await ANGGOTA_DELETE(
      new NextRequest("http://test/api", { method: "DELETE", body: JSON.stringify({ tanggalEfektif: "2026-02-01" }) }),
      { params: Promise.resolve({ id: "tim-1", keanggotaanId: "k-1" }) },
    );
    expect(res.status).toBe(200);
    expect(mocks.keluarkanExecute).toHaveBeenCalledWith(
      expect.objectContaining({ keanggotaanId: "k-1", timKerjaId: "tim-1", tanggalEfektif: expect.any(Date) }),
    );
  });

  it("409 — keluarkan baris sudah tertutup", async () => {
    mocks.keluarkanExecute.mockResolvedValue({ ok: false, error: new ConflictError("sudah tutup") });
    const res = await ANGGOTA_DELETE(
      new NextRequest("http://test/api", { method: "DELETE", body: JSON.stringify({ tanggalEfektif: "2026-02-01" }) }),
      { params: Promise.resolve({ id: "tim-1", keanggotaanId: "k-1" }) },
    );
    expect(res.status).toBe(409);
  });
});

describe("GET /api/v1/tim-kerja/[id] — 401", () => {
  it("401 — tidak terautentikasi", async () => {
    mocks.requireDashboardRead.mockRejectedValue(new AuthenticationError());
    const res = await DETAIL_GET(new NextRequest("http://test/api"), { params: Promise.resolve({ id: "tim-1" }) });
    expect(res.status).toBe(401);
  });

  it("404 — tim tidak ditemukan", async () => {
    mocks.getExecute.mockResolvedValue({ ok: false, error: new NotFoundError("tidak ada") });
    const res = await DETAIL_GET(new NextRequest("http://test/api"), { params: Promise.resolve({ id: "x" }) });
    expect(res.status).toBe(404);
  });
});
