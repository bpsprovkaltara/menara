import { beforeEach, describe, expect, it, vi } from "bun:test";
import { hoisted } from "./helpers/bun-compat";
import { NextRequest } from "next/server";
import { ValidationError } from "../src/core/errors/domain-error";

const mocks = hoisted(() => ({ requireWrite: vi.fn(), execute: vi.fn() }));

vi.mock("@/shared/lib/authz", () => ({ requireWrite: mocks.requireWrite }));
vi.mock("@/application/composition/unit-kerja", () => ({
  resolveTetapkanJabatanKabagUmumUseCase: () => ({ execute: mocks.execute }),
}));

import { PUT } from "../src/app/api/v1/unit-kerja/[id]/jabatan-kabag-umum/route";

const UNIT_ID = "11111111-1111-4111-8111-111111111111";
const JABATAN_ID = "44444444-4444-4444-8444-444444444444";
const params = { params: Promise.resolve({ id: UNIT_ID }) };
const req = (body: unknown) =>
  new NextRequest("http://test/api", {
    method: "PUT",
    body: JSON.stringify(body),
    headers: { "Content-Type": "application/json" },
  });

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requireWrite.mockResolvedValue({ user: { id: "user-1", role: "ADMIN" } });
  mocks.execute.mockResolvedValue({ ok: true, value: { unitKerjaId: UNIT_ID, jabatanKabagUmumId: JABATAN_ID } });
});

describe("PUT /api/v1/unit-kerja/:id/jabatan-kabag-umum", () => {
  it("200 — meneruskan jabatan dan aktor ke use case", async () => {
    const res = await PUT(req({ jabatanId: JABATAN_ID }), params);
    expect(res.status).toBe(200);
    expect(mocks.execute).toHaveBeenCalledWith({ unitKerjaId: UNIT_ID, jabatanId: JABATAN_ID, actorId: "user-1" });
  });

  it("200 — null mengosongkan pilihan", async () => {
    const res = await PUT(req({ jabatanId: null }), params);
    expect(res.status).toBe(200);
    expect(mocks.execute).toHaveBeenCalledWith(expect.objectContaining({ jabatanId: null }));
  });

  it("400 — body tidak valid tidak sampai ke use case", async () => {
    for (const body of [{}, { jabatanId: "bukan-uuid" }, null]) {
      expect((await PUT(req(body), params)).status).toBe(400);
    }
    expect(mocks.execute).not.toHaveBeenCalled();
  });

  it("400 — satker kabupaten/kota ditolak use case", async () => {
    mocks.execute.mockResolvedValue({ ok: false, error: new ValidationError("hanya provinsi") });
    expect((await PUT(req({ jabatanId: JABATAN_ID }), params)).status).toBe(400);
  });

  it("401/403 dari guard menghentikan permintaan", async () => {
    mocks.requireWrite.mockRejectedValue(new Error("tolak"));
    const res = await PUT(req({ jabatanId: JABATAN_ID }), params);
    expect(res.status).toBeGreaterThanOrEqual(400);
    expect(mocks.execute).not.toHaveBeenCalled();
  });
});
