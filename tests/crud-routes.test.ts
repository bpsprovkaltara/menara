/**
 * Test route CRUD seragam di /api/v1: riwayat-jabatan, dokumen-kepegawaian,
 * penetapan-pak, formasi-jabatan, penugasan-jabatan. Memeriksa urutan
 * guard → validasi Zod → use case → envelope, serta pemetaan error domain.
 * Guard dan use case di-mock; schema Zod dan withErrorMapping nyata.
 */

import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

// Kelas error harus berasal dari registry modul yang sama dengan route; setelah
// vi.resetModules() impor statis akan menjadi kelas berbeda dan instanceof gagal.
type Errors = typeof import("../src/core/errors/domain-error");
let AuthenticationError: Errors["AuthenticationError"];
let AuthorizationError: Errors["AuthorizationError"];
let ConflictError: Errors["ConflictError"];
let NotFoundError: Errors["NotFoundError"];
const loadErrors = async () => {
  ({ AuthenticationError, AuthorizationError, ConflictError, NotFoundError } = await import(
    "../src/core/errors/domain-error"
  ));
};

const guards = vi.hoisted(() => ({
  requireHrRead: vi.fn(),
  requireRole: vi.fn(),
  requireWrite: vi.fn(),
}));

vi.mock("@/shared/lib/authz", () => guards);

type Handler = (req: NextRequest, ctx?: never) => Promise<Response>;
type IdHandler = (
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> },
) => Promise<Response>;

interface Spec {
  /** Nama folder route di src/app/api/v1. */
  dir: string;
  /** Nama modul composition (src/application/composition/<comp>). */
  comp: string;
  /** Sufiks resolver, mis. "RiwayatJabatan" → resolveListRiwayatJabatanUseCase. */
  entity: string;
  /** Guard baca pada GET list. */
  listGuard: "requireHrRead" | "requireRole";
  /** Route [id] punya GET detail. */
  hasGetById: boolean;
  createBody: Record<string, unknown>;
  /** Body tidak valid untuk create dan update. */
  invalidCreate: Record<string, unknown>;
  invalidUpdate: Record<string, unknown>;
  updateBody: Record<string, unknown>;
  /** Query list yang ditolak schema. */
  invalidQuery: string;
}

const UUID = "11111111-1111-4111-8111-111111111111";
const UUID2 = "22222222-2222-4222-8222-222222222222";

const SPECS: Spec[] = [
  {
    dir: "riwayat-jabatan",
    comp: "riwayat-jabatan",
    entity: "RiwayatJabatan",
    listGuard: "requireHrRead",
    hasGetById: true,
    createBody: {
      pegawaiId: UUID,
      unitKerjaId: UUID2,
      jabatan: "Statistisi Ahli Pertama",
      tglMulai: "2024-01-01",
    },
    invalidCreate: { jabatan: "tanpa pegawai" },
    updateBody: { jabatan: "Statistisi Ahli Muda" },
    invalidUpdate: { unitKerjaId: "bukan-uuid" },
    invalidQuery: "?limit=0",
  },
  {
    dir: "dokumen-kepegawaian",
    comp: "dokumen-kepegawaian",
    entity: "DokumenKepegawaian",
    listGuard: "requireHrRead",
    hasGetById: true,
    createBody: {
      pegawaiId: UUID,
      jenis: "SK_PENGANGKATAN",
      nama: "SK CPNS",
      fileUrl: "https://example.test/sk.pdf",
    },
    invalidCreate: { pegawaiId: UUID, jenis: "BUKAN_JENIS", nama: "x", fileUrl: "https://example.test/x" },
    updateBody: { nama: "SK CPNS revisi" },
    invalidUpdate: { fileUrl: "bukan-url" },
    invalidQuery: "?page=0",
  },
  {
    dir: "penetapan-pak",
    comp: "penetapan-pak",
    entity: "PenetapanPak",
    listGuard: "requireRole",
    hasGetById: true,
    createBody: { pegawaiId: UUID, tanggalPak: "2024-06-30", nilaiPakLama: 12.5 },
    invalidCreate: { pegawaiId: UUID, nilaiPakLama: -1 },
    updateBody: { nilaiPakLama: 20 },
    invalidUpdate: { nilaiPakLama: -5 },
    invalidQuery: "?pegawaiId=bukan-uuid",
  },
  {
    dir: "formasi-jabatan",
    comp: "formasi-jabatan",
    entity: "FormasiJabatan",
    listGuard: "requireRole",
    hasGetById: true,
    createBody: { satkerId: UUID, jabatanId: UUID2 },
    invalidCreate: { satkerId: UUID },
    updateBody: { jabatanId: UUID2 },
    invalidUpdate: { satkerId: "bukan-uuid" },
    invalidQuery: "?limit=101",
  },
  {
    dir: "penugasan-jabatan",
    comp: "penugasan-jabatan",
    entity: "PenugasanJabatan",
    listGuard: "requireHrRead",
    hasGetById: false,
    createBody: { formasiJabatanId: UUID, pegawaiId: UUID2, statusPengisian: "DEFINITIF" },
    invalidCreate: { formasiJabatanId: UUID, pegawaiId: UUID2, statusPengisian: "ASAL" },
    updateBody: { tglSelesai: "2025-01-01" },
    invalidUpdate: { statusPengisian: "ASAL" },
    invalidQuery: "?aktif=mungkin",
  },
];

const json = (method: string, body?: unknown, search = "") =>
  new NextRequest(`http://test/api${search}`, {
    method,
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
const idCtx = { params: Promise.resolve({ id: "row-1" }) };

describe.each(SPECS)("CRUD route /api/v1/$dir", (spec) => {
  const exec = {
    list: vi.fn(),
    create: vi.fn(),
    get: vi.fn(),
    update: vi.fn(),
    del: vi.fn(),
  };
  const entity = { toJSON: () => ({ id: "row-1" }) };
  let collection: Record<string, Handler>;
  let item: Record<string, IdHandler>;

  beforeEach(async () => {
    vi.resetModules();
    await loadErrors();
    vi.clearAllMocks();
    guards.requireHrRead.mockResolvedValue({ user: { id: "u-1", role: "ADMIN" } });
    guards.requireRole.mockResolvedValue({ user: { id: "u-1", role: "ADMIN" } });
    guards.requireWrite.mockResolvedValue({ user: { id: "u-1", role: "ADMIN" } });
    exec.list.mockResolvedValue({ ok: true, value: { data: [entity], total: 1 } });
    exec.create.mockResolvedValue({ ok: true, value: entity });
    exec.get.mockResolvedValue({ ok: true, value: entity });
    exec.update.mockResolvedValue({ ok: true, value: entity });
    exec.del.mockResolvedValue({ ok: true, value: undefined });

    const e = spec.entity;
    vi.doMock(`@/application/composition/${spec.comp}`, () => ({
      [`resolveList${e}UseCase`]: () => ({ execute: exec.list }),
      [`resolveCreate${e}UseCase`]: () => ({ execute: exec.create }),
      [`resolveGet${e}UseCase`]: () => ({ execute: exec.get }),
      [`resolveUpdate${e}UseCase`]: () => ({ execute: exec.update }),
      [`resolveDelete${e}UseCase`]: () => ({ execute: exec.del }),
    }));
    collection = (await import(/* @vite-ignore */ `../src/app/api/v1/${spec.dir}/route`)) as never;
    item = (await import(/* @vite-ignore */ `../src/app/api/v1/${spec.dir}/[id]/route`)) as never;
  });

  describe("GET (list)", () => {
    it("200 — envelope data + total (meta di tingkat atas), guard baca dipanggil", async () => {
      const res = await collection.GET(json("GET"));
      expect(res.status).toBe(200);
      expect(await res.json()).toMatchObject({
        success: true,
        data: [{ id: "row-1" }],
        total: 1,
      });
      expect(guards[spec.listGuard]).toHaveBeenCalledTimes(1);
      expect(exec.list).toHaveBeenCalledTimes(1);
    });

    it("400 — query tidak valid ditolak sebelum use case", async () => {
      const res = await collection.GET(json("GET", undefined, spec.invalidQuery));
      expect(res.status).toBe(400);
      expect(exec.list).not.toHaveBeenCalled();
    });

    it("401 — tanpa sesi", async () => {
      guards[spec.listGuard].mockRejectedValue(new AuthenticationError());
      const res = await collection.GET(json("GET"));
      expect(res.status).toBe(401);
      expect(exec.list).not.toHaveBeenCalled();
    });

    it("403 — role tidak diizinkan", async () => {
      guards[spec.listGuard].mockRejectedValue(new AuthorizationError());
      const res = await collection.GET(json("GET"));
      expect(res.status).toBe(403);
      expect(exec.list).not.toHaveBeenCalled();
    });
  });

  describe("POST (create)", () => {
    it("201 — membuat resource", async () => {
      const res = await collection.POST(json("POST", spec.createBody));
      expect(res.status).toBe(201);
      expect(guards.requireWrite).toHaveBeenCalledTimes(1);
      expect(exec.create).toHaveBeenCalledTimes(1);
    });

    it("400 — body tidak valid", async () => {
      const res = await collection.POST(json("POST", spec.invalidCreate));
      expect(res.status).toBe(400);
      expect(exec.create).not.toHaveBeenCalled();
    });

    it("400 — JSON rusak diperlakukan sebagai body kosong", async () => {
      const req = new NextRequest("http://test/api", { method: "POST", body: "{bukan json" });
      const res = await collection.POST(req);
      expect(res.status).toBe(400);
      expect(exec.create).not.toHaveBeenCalled();
    });

    it("403 — guard tulis menolak, use case tidak jalan", async () => {
      guards.requireWrite.mockRejectedValue(new AuthorizationError());
      const res = await collection.POST(json("POST", spec.createBody));
      expect(res.status).toBe(403);
      expect(exec.create).not.toHaveBeenCalled();
    });

    it("409 — konflik domain dipetakan", async () => {
      exec.create.mockResolvedValue({ ok: false, error: new ConflictError("duplikat") });
      const res = await collection.POST(json("POST", spec.createBody));
      expect(res.status).toBe(409);
    });
  });

  if (spec.hasGetById) {
    describe("GET /[id]", () => {
      it("200 — detail", async () => {
        const res = await item.GET(json("GET"), idCtx);
        expect(res.status).toBe(200);
        expect(await res.json()).toMatchObject({ success: true, data: { id: "row-1" } });
        expect(exec.get).toHaveBeenCalledWith("row-1");
      });

      it("404 — tidak ditemukan", async () => {
        exec.get.mockResolvedValue({ ok: false, error: new NotFoundError("tidak ada") });
        const res = await item.GET(json("GET"), idCtx);
        expect(res.status).toBe(404);
      });

      it("403 — guard baca menolak", async () => {
        guards.requireHrRead.mockRejectedValue(new AuthorizationError());
        const res = await item.GET(json("GET"), idCtx);
        expect(res.status).toBe(403);
        expect(exec.get).not.toHaveBeenCalled();
      });
    });
  }

  describe("PATCH /[id]", () => {
    it("200 — memperbarui resource", async () => {
      const res = await item.PATCH(json("PATCH", spec.updateBody), idCtx);
      expect(res.status).toBe(200);
      expect(exec.update).toHaveBeenCalledTimes(1);
      expect(exec.update.mock.calls[0][0]).toBe("row-1");
    });

    it("400 — body tidak valid", async () => {
      const res = await item.PATCH(json("PATCH", spec.invalidUpdate), idCtx);
      expect(res.status).toBe(400);
      expect(exec.update).not.toHaveBeenCalled();
    });

    it("403 — guard tulis menolak", async () => {
      guards.requireWrite.mockRejectedValue(new AuthorizationError());
      const res = await item.PATCH(json("PATCH", spec.updateBody), idCtx);
      expect(res.status).toBe(403);
      expect(exec.update).not.toHaveBeenCalled();
    });

    it("404 — tidak ditemukan", async () => {
      exec.update.mockResolvedValue({ ok: false, error: new NotFoundError("tidak ada") });
      const res = await item.PATCH(json("PATCH", spec.updateBody), idCtx);
      expect(res.status).toBe(404);
    });
  });

  describe("DELETE /[id]", () => {
    it("204 — menghapus resource", async () => {
      const res = await item.DELETE(json("DELETE"), idCtx);
      expect(res.status).toBe(204);
      expect(exec.del).toHaveBeenCalledWith("row-1");
    });

    it("403 — guard tulis menolak", async () => {
      guards.requireWrite.mockRejectedValue(new AuthorizationError());
      const res = await item.DELETE(json("DELETE"), idCtx);
      expect(res.status).toBe(403);
      expect(exec.del).not.toHaveBeenCalled();
    });

    it("404 — tidak ditemukan", async () => {
      exec.del.mockResolvedValue({ ok: false, error: new NotFoundError("tidak ada") });
      const res = await item.DELETE(json("DELETE"), idCtx);
      expect(res.status).toBe(404);
    });
  });
});

describe("POST /api/v1/dokumen-kepegawaian — uploadedById", () => {
  it("diisi dari sesi bila body tidak menyebutkan", async () => {
    vi.resetModules();
    const create = vi.fn().mockResolvedValue({ ok: true, value: { toJSON: () => ({ id: "d-1" }) } });
    guards.requireWrite.mockResolvedValue({ user: { id: "session-user", role: "ADMIN" } });
    vi.doMock("@/application/composition/dokumen-kepegawaian", () => ({
      resolveCreateDokumenKepegawaianUseCase: () => ({ execute: create }),
    }));
    const { POST } = await import("../src/app/api/v1/dokumen-kepegawaian/route");
    const res = await POST(
      json("POST", {
        pegawaiId: UUID,
        jenis: "SK_PENGANGKATAN",
        nama: "SK",
        fileUrl: "https://example.test/sk.pdf",
      }),
    );
    expect(res.status).toBe(201);
    expect(create).toHaveBeenCalledWith(expect.objectContaining({ uploadedById: "session-user" }));
  });
});
