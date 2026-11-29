/**
 * Test route petugas layanan: hanya ADMIN/SUPER_ADMIN (requireWrite) yang boleh
 * membaca, menetapkan, dan mengakhiri. Penolakan terjadi sebelum use case.
 */
import { beforeEach, describe, expect, it, vi } from "bun:test";
import { hoisted } from "./helpers/bun-compat";
import { NextRequest } from "next/server";
import { AuthorizationError, ConflictError } from "../src/core/errors/domain-error";

const mocks = hoisted(() => ({
  requireWrite: vi.fn(),
  tetapkan: vi.fn(),
  akhiri: vi.fn(),
  list: vi.fn(),
}));

vi.mock("@/shared/lib/authz", () => ({ requireWrite: mocks.requireWrite }));
vi.mock("@/application/composition/petugas-layanan", () => ({
  resolveTetapkanPetugasLayananUseCase: () => ({ execute: mocks.tetapkan }),
  resolveAkhiriPetugasLayananUseCase: () => ({ execute: mocks.akhiri }),
  resolveDaftarPetugasLayananUseCase: () => ({ execute: mocks.list }),
}));

import { GET, POST } from "../src/app/api/v1/petugas-layanan/route";
import { PATCH } from "../src/app/api/v1/petugas-layanan/[id]/route";

const SATKER = "11111111-1111-4111-8111-111111111111";
const PEGAWAI = "33333333-3333-4333-8333-333333333333";
const ID = "55555555-5555-4555-8555-555555555555";
const baris = { id: ID };

const json = (method: string, body: unknown) =>
  new NextRequest("http://test/api/v1/petugas-layanan", {
    method,
    body: JSON.stringify(body),
    headers: { "Content-Type": "application/json" },
  });
const params = { params: Promise.resolve({ id: ID }) };

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requireWrite.mockResolvedValue({ user: { id: "user-1", role: "ADMIN" } });
  mocks.tetapkan.mockResolvedValue({ ok: true, value: baris });
  mocks.akhiri.mockResolvedValue({ ok: true, value: baris });
  mocks.list.mockResolvedValue({ ok: true, value: [baris] });
});

describe("akses", () => {
  it("403 untuk peran tanpa izin tulis di GET, POST, dan PATCH; use case tidak dipanggil", async () => {
    mocks.requireWrite.mockRejectedValue(new AuthorizationError());
    expect((await GET()).status).toBe(403);
    expect((await POST(json("POST", { satkerId: SATKER, pegawaiId: PEGAWAI, tanggalMulai: "2026-01-01" }))).status).toBe(403);
    expect((await PATCH(json("PATCH", { tanggalSelesai: "2026-06-01" }), params)).status).toBe(403);
    expect(mocks.list).not.toHaveBeenCalled();
    expect(mocks.tetapkan).not.toHaveBeenCalled();
    expect(mocks.akhiri).not.toHaveBeenCalled();
  });
});

describe("GET /api/v1/petugas-layanan", () => {
  it("200 dengan daftar", async () => {
    const res = await GET();
    expect(res.status).toBe(200);
    expect((await res.json()).data).toEqual([baris]);
  });
});

describe("POST /api/v1/petugas-layanan", () => {
  it("201 dan meneruskan aktor serta tanggal sebagai Date", async () => {
    const res = await POST(json("POST", { satkerId: SATKER, pegawaiId: PEGAWAI, tanggalMulai: "2026-01-01" }));
    expect(res.status).toBe(201);
    expect(mocks.tetapkan).toHaveBeenCalledWith({
      satkerId: SATKER, pegawaiId: PEGAWAI, tanggalMulai: new Date("2026-01-01T00:00:00Z"),
      tanggalSelesai: null, actorId: "user-1",
    });
  });

  it("400 untuk tanggal yang bukan YYYY-MM-DD atau id yang bukan UUID", async () => {
    expect((await POST(json("POST", { satkerId: SATKER, pegawaiId: PEGAWAI, tanggalMulai: "1 Januari" }))).status).toBe(400);
    expect((await POST(json("POST", { satkerId: "x", pegawaiId: PEGAWAI, tanggalMulai: "2026-01-01" }))).status).toBe(400);
    expect(mocks.tetapkan).not.toHaveBeenCalled();
  });

  it("409 saat use case menolak karena bentrok", async () => {
    mocks.tetapkan.mockResolvedValue({ ok: false, error: new ConflictError("ganda") });
    const res = await POST(json("POST", { satkerId: SATKER, pegawaiId: PEGAWAI, tanggalMulai: "2026-01-01" }));
    expect(res.status).toBe(409);
  });
});

describe("PATCH /api/v1/petugas-layanan/[id]", () => {
  it("200 dan meneruskan tanggal selesai", async () => {
    const res = await PATCH(json("PATCH", { tanggalSelesai: "2026-06-01" }), params);
    expect(res.status).toBe(200);
    expect(mocks.akhiri).toHaveBeenCalledWith({
      id: ID, tanggalSelesai: new Date("2026-06-01T00:00:00Z"), actorId: "user-1",
    });
  });

  it("400 tanpa tanggal selesai", async () => {
    expect((await PATCH(json("PATCH", {}), params)).status).toBe(400);
    expect(mocks.akhiri).not.toHaveBeenCalled();
  });
});
