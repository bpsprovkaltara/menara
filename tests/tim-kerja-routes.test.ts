/**
 * Test route: /api/v1/tim-kerja/* — status, envelope, role guard, dan scope
 * KEPALA. Pola vi.hoisted + vi.mock persis tests/periode-perencanaan-routes.
 * Kontrak org-wide: tanpa unitKerjaId/peran/jenis/PRIMARY; slot + satker wajib.
 */

import { beforeEach, describe, expect, it, vi } from "bun:test";
import { hoisted } from "./helpers/bun-compat";
import { NextRequest } from "next/server";
import {
  AuthenticationError,
  AuthorizationError,
  ConflictError,
  NotFoundError,
  ValidationError,
} from "../src/core/errors/domain-error";

const mocks = hoisted(() => ({
  requireScoped: vi.fn(),
  requireWrite: vi.fn(),
  listExecute: vi.fn(),
  getExecute: vi.fn(),
  createExecute: vi.fn(),
  updateExecute: vi.fn(),
  deleteExecute: vi.fn(),
  tambahExecute: vi.fn(),
  ubahJabatanPenugasanExecute: vi.fn(),
  keluarkanExecute: vi.fn(),
}));

vi.mock("@/shared/lib/authz", () => ({
  requireScoped: mocks.requireScoped,
  requireWrite: mocks.requireWrite,
}));

/** Bentuk balikan `requireScoped` untuk sesi ADMIN tak terbatas. */
const scopedAdmin = (scope: string[] | null = null) => ({
  session: { user: { id: "user-1", role: "ADMIN" } },
  scope,
});

vi.mock("@/application/composition/tim-kerja", () => ({
  resolveListTimKerjaUseCase: () => ({ execute: mocks.listExecute }),
  resolveGetTimKerjaUseCase: () => ({ execute: mocks.getExecute }),
  resolveCreateTimKerjaUseCase: () => ({ execute: mocks.createExecute }),
  resolveUpdateTimKerjaUseCase: () => ({ execute: mocks.updateExecute }),
  resolveDeleteTimKerjaUseCase: () => ({ execute: mocks.deleteExecute }),
  resolveTambahkanAnggotaTimUseCase: () => ({ execute: mocks.tambahExecute }),
  resolveUbahJabatanPenugasanAnggotaUseCase: () => ({
    execute: mocks.ubahJabatanPenugasanExecute,
  }),
  resolveKeluarkanPegawaiDariTimUseCase: () => ({ execute: mocks.keluarkanExecute }),
}));

import { GET as LIST_GET, POST as TIM_POST } from "../src/app/api/v1/tim-kerja/route";
import { GET as DETAIL_GET, PATCH as TIM_PATCH, DELETE as TIM_DELETE } from "../src/app/api/v1/tim-kerja/[id]/route";
import { POST as ANGGOTA_POST } from "../src/app/api/v1/tim-kerja/[id]/anggota/route";
import { PATCH as ANGGOTA_PATCH, DELETE as ANGGOTA_DELETE } from "../src/app/api/v1/tim-kerja/[id]/anggota/[keanggotaanId]/route";

const PEGAWAI_UUID = "00000000-0000-4000-8000-000000000000";
const UNIT_UUID = "11111111-1111-4111-8111-111111111111";
const JP_UUID = "22222222-2222-4222-8222-222222222222";
const FUNGSI_UUID = "33333333-3333-4333-8333-333333333333";

const timJson = {
  id: "tim-1",
  fungsiTimId: FUNGSI_UUID,
  nama: "Tim Sosial",
  deskripsi: null,
  kodeEksternal: null,
  berlakuPadaJenisSatker: ["KABUPATEN"],
  jabatanPenugasanIds: [JP_UUID],
  tglMulai: null,
  tglSelesai: null,
  createdAt: new Date(),
  updatedAt: new Date(),
  deletedAt: null,
};

const createBody = {
  nama: "Tim Sosial",
  berlakuPadaJenisSatker: ["KABUPATEN"],
  jabatanPenugasanIds: [JP_UUID],
};

const anggotaBody = {
  pegawaiId: PEGAWAI_UUID,
  unitKerjaId: UNIT_UUID,
  jabatanPenugasanId: JP_UUID,
  tanggalEfektif: "2026-02-01",
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requireScoped.mockResolvedValue(scopedAdmin());
  mocks.requireWrite.mockResolvedValue({ user: { id: "user-1", role: "ADMIN" } });
  mocks.listExecute.mockResolvedValue({
    ok: true,
    value: {
      rows: [{ tim: { toJSON: () => timJson }, ringkasan: { anggotaTotal: 0, slot: [{ id: JP_UUID }] } }],
      total: 1,
    },
  });
  mocks.getExecute.mockResolvedValue({ ok: true, value: { tim: { toJSON: () => timJson }, anggota: [] } });
  mocks.createExecute.mockResolvedValue({ ok: true, value: { toJSON: () => timJson } });
  mocks.updateExecute.mockResolvedValue({ ok: true, value: { toJSON: () => timJson } });
  mocks.deleteExecute.mockResolvedValue({ ok: true, value: undefined });
  mocks.tambahExecute.mockResolvedValue({ ok: true, value: { toJSON: () => ({ id: "k-1" }) } });
  mocks.ubahJabatanPenugasanExecute.mockResolvedValue({ ok: true, value: { toJSON: () => ({ id: "k-1" }) } });
  mocks.keluarkanExecute.mockResolvedValue({ ok: true, value: undefined });
});

describe("GET /api/v1/tim-kerja", () => {
  it("200 — envelope sukses + ringkasan", async () => {
    const res = await LIST_GET(new NextRequest("http://test/api?page=1"));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.data[0]).toMatchObject({ id: "tim-1", ringkasan: { anggotaTotal: 0 } });
    expect(body.total).toBe(1);
  });

  it("meneruskan unitKerjaIds null → undefined ke use case (ADMIN tak scoped)", async () => {
    mocks.requireScoped.mockResolvedValue(scopedAdmin(null));
    await LIST_GET(new NextRequest("http://test/api"));
    expect(mocks.listExecute).toHaveBeenCalledWith(
      expect.objectContaining({ unitKerjaIds: undefined }),
    );
  });

  it("meneruskan jenisSatker query ke use case", async () => {
    await LIST_GET(new NextRequest("http://test/api?jenisSatker=KABUPATEN"));
    expect(mocks.listExecute).toHaveBeenCalledWith(
      expect.objectContaining({ jenisSatker: "KABUPATEN" }),
    );
  });

  it("403 — PEGAWAI/KEPALA ditolak tulis pada POST", async () => {
    mocks.requireWrite.mockRejectedValue(new AuthorizationError());
    const res = await TIM_POST(
      new NextRequest("http://test/api", { method: "POST", body: JSON.stringify(createBody) }),
    );
    expect(res.status).toBe(403);
  });

  it("400 — body tak dikenal ditolak (.strict)", async () => {
    const res = await TIM_POST(
      new NextRequest("http://test/api", {
        method: "POST",
        body: JSON.stringify({ ...createBody, hax: 1 }),
      }),
    );
    expect(res.status).toBe(400);
  });
});

describe("POST /api/v1/tim-kerja", () => {
  it("201 — sukses create org-wide", async () => {
    const res = await TIM_POST(
      new NextRequest("http://test/api", { method: "POST", body: JSON.stringify(createBody) }),
    );
    expect(res.status).toBe(201);
    expect(mocks.createExecute).toHaveBeenCalledWith(
      expect.objectContaining({
        nama: "Tim Sosial",
        berlakuPadaJenisSatker: ["KABUPATEN"],
        jabatanPenugasanIds: [JP_UUID],
      }),
    );
  });

  it("400 — unitKerjaId ditolak (.strict)", async () => {
    const res = await TIM_POST(
      new NextRequest("http://test/api", {
        method: "POST",
        body: JSON.stringify({ ...createBody, unitKerjaId: UNIT_UUID }),
      }),
    );
    expect(res.status).toBe(400);
    expect(mocks.createExecute).not.toHaveBeenCalled();
  });

  it("400 — tanpa jabatanPenugasanIds", async () => {
    const res = await TIM_POST(
      new NextRequest("http://test/api", {
        method: "POST",
        body: JSON.stringify({
          nama: "Tim Sosial",
          berlakuPadaJenisSatker: ["KABUPATEN"],
        }),
      }),
    );
    expect(res.status).toBe(400);
    expect(mocks.createExecute).not.toHaveBeenCalled();
  });
});

describe("POST /api/v1/tim-kerja/[id]/anggota", () => {
  it("400 — jenis ditolak (.strict)", async () => {
    const res = await ANGGOTA_POST(
      new NextRequest("http://test/api", {
        method: "POST",
        body: JSON.stringify({ ...anggotaBody, jenis: "PRIMARY" }),
      }),
      { params: Promise.resolve({ id: "tim-1" }) },
    );
    expect(res.status).toBe(400);
    expect(mocks.tambahExecute).not.toHaveBeenCalled();
  });

  it("400 — peran ditolak (.strict)", async () => {
    const res = await ANGGOTA_POST(
      new NextRequest("http://test/api", {
        method: "POST",
        body: JSON.stringify({ ...anggotaBody, peran: "ANGGOTA" }),
      }),
      { params: Promise.resolve({ id: "tim-1" }) },
    );
    expect(res.status).toBe(400);
    expect(mocks.tambahExecute).not.toHaveBeenCalled();
  });

  it("201 — sukses tambah anggota dengan unitKerjaId + jabatanPenugasanId", async () => {
    const res = await ANGGOTA_POST(
      new NextRequest("http://test/api", {
        method: "POST",
        body: JSON.stringify(anggotaBody),
      }),
      { params: Promise.resolve({ id: "tim-1" }) },
    );
    expect(res.status).toBe(201);
    expect(mocks.tambahExecute).toHaveBeenCalledWith(
      expect.objectContaining({
        timKerjaId: "tim-1",
        pegawaiId: PEGAWAI_UUID,
        unitKerjaId: UNIT_UUID,
        jabatanPenugasanId: JP_UUID,
        actorId: "user-1",
      }),
    );
  });

  it("409 — pegawai sudah anggota aktif di satker yang sama", async () => {
    mocks.tambahExecute.mockResolvedValue({ ok: false, error: new ConflictError("sudah anggota") });
    const res = await ANGGOTA_POST(
      new NextRequest("http://test/api", {
        method: "POST",
        body: JSON.stringify(anggotaBody),
      }),
      { params: Promise.resolve({ id: "tim-1" }) },
    );
    expect(res.status).toBe(409);
  });

  it("400 — satker di luar cakupan → ValidationError", async () => {
    mocks.tambahExecute.mockResolvedValue({
      ok: false,
      error: new ValidationError("satker di luar cakupan"),
    });
    const res = await ANGGOTA_POST(
      new NextRequest("http://test/api", {
        method: "POST",
        body: JSON.stringify(anggotaBody),
      }),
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

  it("200 — deskripsi dan tanggal null (kosongkan pada edit)", async () => {
    const res = await TIM_PATCH(
      new NextRequest("http://test/api", {
        method: "PATCH",
        body: JSON.stringify({
          deskripsi: null,
          tglMulai: null,
          tglSelesai: null,
        }),
      }),
      { params: Promise.resolve({ id: "tim-1" }) },
    );
    expect(res.status).toBe(200);
    expect(mocks.updateExecute).toHaveBeenCalledWith(
      expect.objectContaining({
        id: "tim-1",
        deskripsi: null,
        tglMulai: null,
        tglSelesai: null,
      }),
    );
  });

  it("400 — fungsiTimId ditolak (.strict)", async () => {
    const res = await TIM_PATCH(
      new NextRequest("http://test/api", {
        method: "PATCH",
        body: JSON.stringify({ fungsiTimId: FUNGSI_UUID }),
      }),
      { params: Promise.resolve({ id: "tim-1" }) },
    );
    expect(res.status).toBe(400);
    expect(mocks.updateExecute).not.toHaveBeenCalled();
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
  it("PATCH — ubah jabatan penugasan sukses", async () => {
    const res = await ANGGOTA_PATCH(
      new NextRequest("http://test/api", {
        method: "PATCH",
        body: JSON.stringify({ jabatanPenugasanId: JP_UUID, tanggalEfektif: "2026-02-01" }),
      }),
      { params: Promise.resolve({ id: "tim-1", keanggotaanId: "k-1" }) },
    );
    expect(res.status).toBe(200);
    expect(mocks.ubahJabatanPenugasanExecute).toHaveBeenCalledWith(
      expect.objectContaining({
        keanggotaanId: "k-1",
        timKerjaId: "tim-1",
        jabatanPenugasanId: JP_UUID,
      }),
    );
  });

  it("PATCH — peran ditolak (.strict)", async () => {
    const res = await ANGGOTA_PATCH(
      new NextRequest("http://test/api", {
        method: "PATCH",
        body: JSON.stringify({ peran: "KETUA", tanggalEfektif: "2026-02-01" }),
      }),
      { params: Promise.resolve({ id: "tim-1", keanggotaanId: "k-1" }) },
    );
    expect(res.status).toBe(400);
    expect(mocks.ubahJabatanPenugasanExecute).not.toHaveBeenCalled();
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
    mocks.requireScoped.mockRejectedValue(new AuthenticationError());
    const res = await DETAIL_GET(new NextRequest("http://test/api"), { params: Promise.resolve({ id: "tim-1" }) });
    expect(res.status).toBe(401);
  });

  it("404 — tim tidak ditemukan", async () => {
    mocks.getExecute.mockResolvedValue({ ok: false, error: new NotFoundError("tidak ada") });
    const res = await DETAIL_GET(new NextRequest("http://test/api"), { params: Promise.resolve({ id: "x" }) });
    expect(res.status).toBe(404);
  });
});
