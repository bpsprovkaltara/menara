/**
 * Test route: permukaan tulis kepala satker.
 *
 * Yang dijaga di sini bukan sekadar status code, tapi satu keputusan
 * arsitektur: `kepalaId` menentukan scope data role KEPALA, jadi ia hanya
 * boleh ditulis lewat endpoint khusus yang memvalidasi penugasan dan mencatat
 * audit. PATCH generik `/api/v1/unit-kerja/:id` harus MENOLAK `kepalaId` —
 * kalau ia diam-diam mengabaikannya, pemanggil lama akan mengira penetapan
 * berhasil padahal tidak terjadi apa-apa.
 */

import { beforeEach, describe, expect, it, vi } from "bun:test";
import { hoisted } from "./helpers/bun-compat";
import { NextRequest } from "next/server";
import { ConflictError } from "../src/core/errors/domain-error";

const mocks = hoisted(() => ({
  requireWrite: vi.fn(),
  requireHrRead: vi.fn(),
  requireRole: vi.fn(),
  updateExecute: vi.fn(),
  getExecute: vi.fn(),
  deleteExecute: vi.fn(),
  createExecute: vi.fn(),
  tetapkanKepalaExecute: vi.fn(),
}));

vi.mock("@/shared/lib/authz", () => ({
  requireWrite: mocks.requireWrite,
  requireHrRead: mocks.requireHrRead,
  requireRole: mocks.requireRole,
}));

vi.mock("@/application/composition/unit-kerja", () => ({
  resolveCreateUnitKerjaUseCase: () => ({ execute: mocks.createExecute }),
  resolveGetUnitKerjaUseCase: () => ({ execute: mocks.getExecute }),
  resolveUpdateUnitKerjaUseCase: () => ({ execute: mocks.updateExecute }),
  resolveDeleteUnitKerjaUseCase: () => ({ execute: mocks.deleteExecute }),
  resolveTetapkanKepalaUnitUseCase: () => ({
    execute: mocks.tetapkanKepalaExecute,
  }),
}));

import { PATCH } from "../src/app/api/v1/unit-kerja/[id]/route";
import { POST } from "../src/app/api/v1/unit-kerja/route";
import { PUT as PUT_KEPALA } from "../src/app/api/v1/unit-kerja/[id]/kepala/route";

const UNIT_ID = "11111111-1111-4111-8111-111111111111";
const PEGAWAI_ID = "33333333-3333-4333-8333-333333333333";

const unitJson = {
  id: UNIT_ID,
  code: "6504",
  name: "BPS Kabupaten Nunukan",
  level: 1,
  parentId: null,
  kepalaId: null,
  sortOrder: 1,
  kodeBps: "6504",
  kodeOrg: "92800",
  jenisSatker: "KABUPATEN",
  createdById: null,
  createdAt: new Date(),
  updatedAt: new Date(),
  deletedAt: null,
};

const params = { params: Promise.resolve({ id: UNIT_ID }) };

function req(body: unknown) {
  return new NextRequest("http://test/api", {
    method: "PUT",
    body: JSON.stringify(body),
    headers: { "Content-Type": "application/json" },
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  const session = { user: { id: "user-1", role: "ADMIN" } };
  mocks.requireWrite.mockResolvedValue(session);
  mocks.requireHrRead.mockResolvedValue(session);
  mocks.requireRole.mockResolvedValue(session);
  mocks.updateExecute.mockResolvedValue({
    ok: true,
    value: { toJSON: () => unitJson },
  });
  mocks.createExecute.mockResolvedValue({
    ok: true,
    value: { toJSON: () => unitJson },
  });
  mocks.tetapkanKepalaExecute.mockResolvedValue({
    ok: true,
    value: { toJSON: () => unitJson },
  });
});

describe("POST /api/v1/unit-kerja", () => {
  it("400 — menolak unit tanpa metadata satker lengkap", async () => {
    const res = await POST(
      new NextRequest("http://test/api/v1/unit-kerja", {
        method: "POST",
        body: JSON.stringify({ code: "6500", name: "BPS Provinsi", level: 1 }),
        headers: { "Content-Type": "application/json" },
      }),
    );

    expect(res.status).toBe(400);
    expect(mocks.createExecute).not.toHaveBeenCalled();
  });

  it("201 — meneruskan satker lengkap dan aktor ke use case", async () => {
    const jabatanKepalaId = "44444444-4444-4444-8444-444444444444";
    const res = await POST(
      new NextRequest("http://test/api/v1/unit-kerja", {
        method: "POST",
        body: JSON.stringify({
          code: "6500",
          name: "BPS Provinsi Kalimantan Utara",
          level: 1,
          parentId: null,
          kodeBps: "6500",
          kodeOrg: "92000",
          jenisSatker: "PROVINSI",
          wilayah: "Prov. Kalimantan Utara",
          jabatanKepalaId,
        }),
        headers: { "Content-Type": "application/json" },
      }),
    );

    expect(res.status).toBe(201);
    expect(mocks.createExecute).toHaveBeenCalledWith(
      expect.objectContaining({
        kodeBps: "6500",
        jenisSatker: "PROVINSI",
        jabatanKepalaId,
        createdById: "user-1",
      }),
    );
  });
});

describe("PATCH /api/v1/unit-kerja/[id]", () => {
  it("400 — menolak kepalaId, jalur penetapan tidak boleh lewat sini", async () => {
    const res = await PATCH(
      new NextRequest("http://test/api", {
        method: "PATCH",
        body: JSON.stringify({ kepalaId: PEGAWAI_ID }),
        headers: { "Content-Type": "application/json" },
      }),
      params
    );

    expect(res.status).toBe(400);
    expect(mocks.updateExecute).not.toHaveBeenCalled();
  });

  it("200 — field non-otorisasi tetap bisa diperbarui", async () => {
    const res = await PATCH(
      new NextRequest("http://test/api", {
        method: "PATCH",
        body: JSON.stringify({ name: "BPS Kabupaten Nunukan" }),
        headers: { "Content-Type": "application/json" },
      }),
      params
    );

    expect(res.status).toBe(200);
    expect(mocks.updateExecute).toHaveBeenCalledWith(
      UNIT_ID,
      expect.objectContaining({ name: "BPS Kabupaten Nunukan" })
    );
  });
});

describe("PUT /api/v1/unit-kerja/[id]/kepala", () => {
  it("200 — meneruskan pegawai dan aktor ke use case", async () => {
    const res = await PUT_KEPALA(req({ pegawaiId: PEGAWAI_ID }), params);

    expect(res.status).toBe(200);
    expect(mocks.tetapkanKepalaExecute).toHaveBeenCalledWith({
      unitKerjaId: UNIT_ID,
      pegawaiId: PEGAWAI_ID,
      actorId: "user-1",
    });
  });

  it("200 — null mencabut kepala", async () => {
    const res = await PUT_KEPALA(req({ pegawaiId: null }), params);

    expect(res.status).toBe(200);
    expect(mocks.tetapkanKepalaExecute).toHaveBeenCalledWith(
      expect.objectContaining({ pegawaiId: null })
    );
  });

  it("409 — pegawai yang tidak mengisi slot ditolak sebagai konflik", async () => {
    mocks.tetapkanKepalaExecute.mockResolvedValue({
      ok: false,
      error: new ConflictError("Budi tidak sedang mengisi jabatan kepala satker ini."),
    });

    const res = await PUT_KEPALA(req({ pegawaiId: PEGAWAI_ID }), params);
    expect(res.status).toBe(409);
  });

  it("400 — pegawaiId bukan uuid ditolak sebelum menyentuh use case", async () => {
    const res = await PUT_KEPALA(req({ pegawaiId: "bukan-uuid" }), params);

    expect(res.status).toBe(400);
    expect(mocks.tetapkanKepalaExecute).not.toHaveBeenCalled();
  });
});
