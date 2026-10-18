import { readFileSync } from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import {
  AuthenticationError,
  AuthorizationError,
  ConflictError,
  NotFoundError,
} from "../src/core/errors/domain-error";
import { err, ok } from "../src/shared-kernel/result";

const mocks = vi.hoisted(() => ({
  requireSession: vi.fn(),
  buat: vi.fn(),
  balas: vi.fn(),
  status: vi.fn(),
  dibaca: vi.fn(),
  ringkasan: vi.fn(),
}));

vi.mock("@/shared/lib/authz", () => ({ requireSession: mocks.requireSession }));
vi.mock("@/application/composition/layanan", () => ({
  resolveBuatTiketUseCase: () => ({ execute: mocks.buat }),
  resolveBalasTiketUseCase: () => ({ execute: mocks.balas }),
  resolveUbahStatusTiketUseCase: () => ({ execute: mocks.status }),
  resolveTandaiTiketDibacaUseCase: () => ({ execute: mocks.dibaca }),
  resolveRingkasanPemberitahuanLayananUseCase: () => ({ execute: mocks.ringkasan }),
}));

import { POST as POST_TIKET } from "../src/app/api/v1/layanan/tiket/route";
import { POST as POST_BALASAN } from "../src/app/api/v1/layanan/tiket/[id]/balasan/route";
import { POST as POST_STATUS } from "../src/app/api/v1/layanan/tiket/[id]/status/route";
import { POST as POST_DIBACA } from "../src/app/api/v1/layanan/tiket/[id]/dibaca/route";
import { GET as GET_PEMBERITAHUAN } from "../src/app/api/v1/layanan/pemberitahuan/route";

const ID = "11111111-1111-4111-8111-111111111111";
const ctx = { params: Promise.resolve({ id: ID }) };

function post(body: unknown, mentah = false) {
  return new NextRequest("http://localhost/api/v1/layanan/x", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: mentah ? (body as string) : JSON.stringify(body),
  });
}

const BUAT_SAH = {
  laci: "KONSULTASI",
  judul: "Cara memakai SIPECUT",
  uraian: "Mohon penjelasan.",
  kirimKeProvinsi: false,
};

interface Kasus {
  nama: string;
  panggil: (body: unknown, mentah?: boolean) => Promise<Response>;
  mock: ReturnType<typeof vi.fn>;
  body: unknown;
  suksesStatus: number;
  suksesValue: unknown;
  argumen: Record<string, unknown>;
}

const KASUS: Kasus[] = [
  {
    nama: "POST /tiket",
    panggil: (b, m) => POST_TIKET(post(b, m)),
    mock: mocks.buat,
    body: BUAT_SAH,
    suksesStatus: 201,
    suksesValue: { id: ID },
    argumen: { userId: "user-1", ...BUAT_SAH },
  },
  {
    nama: "POST /tiket/[id]/balasan",
    panggil: (b, m) => POST_BALASAN(post(b, m), ctx),
    mock: mocks.balas,
    body: { isi: "Terima kasih" },
    suksesStatus: 201,
    suksesValue: { id: "entri-1" },
    argumen: { userId: "user-1", tiketId: ID, isi: "Terima kasih" },
  },
  {
    nama: "POST /tiket/[id]/status",
    panggil: (b, m) => POST_STATUS(post(b, m), ctx),
    mock: mocks.status,
    body: { ke: "SELESAI" },
    suksesStatus: 200,
    suksesValue: { status: "SELESAI" },
    argumen: { userId: "user-1", tiketId: ID, ke: "SELESAI" },
  },
];

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requireSession.mockResolvedValue({ user: { id: "user-1", role: "PEGAWAI" } });
});

describe.each(KASUS)("$nama", (k) => {
  it("tanpa sesi: 401", async () => {
    mocks.requireSession.mockRejectedValueOnce(new AuthenticationError());
    const res = await k.panggil(k.body);
    expect(res.status).toBe(401);
    expect(k.mock).not.toHaveBeenCalled();
  });

  it("body bukan JSON: 400 VALIDATION_ERROR", async () => {
    const res = await k.panggil("bukan json{", true);
    expect(res.status).toBe(400);
    expect((await res.json()).code).toBe("VALIDATION_ERROR");
    expect(k.mock).not.toHaveBeenCalled();
  });

  it("field tambahan (strict): 400", async () => {
    const res = await k.panggil({ ...(k.body as object), pemilikPegawaiId: "x", role: "ADMIN" });
    expect(res.status).toBe(400);
    expect(k.mock).not.toHaveBeenCalled();
  });

  it("sukses: status benar dan use case hanya menerima userId, params, dan data Zod", async () => {
    k.mock.mockResolvedValueOnce(ok(k.suksesValue));
    const res = await k.panggil(k.body);
    expect(res.status).toBe(k.suksesStatus);
    expect((await res.json()).data).toEqual(k.suksesValue);
    expect(k.mock).toHaveBeenCalledWith(k.argumen);
    expect(Object.keys(k.mock.mock.calls[0][0])).not.toContain("role");
  });

  it("NotFound 404, Authorization 403, Conflict 409 dengan details.alasan", async () => {
    k.mock.mockResolvedValueOnce(err(new NotFoundError("Tiket tidak ditemukan")));
    expect((await k.panggil(k.body)).status).toBe(404);

    k.mock.mockResolvedValueOnce(err(new AuthorizationError("x", { alasan: "AKTOR" })));
    expect((await k.panggil(k.body)).status).toBe(403);

    k.mock.mockResolvedValueOnce(err(new ConflictError("x", { alasan: "TIKET_DITUTUP" })));
    const res = await k.panggil(k.body);
    expect(res.status).toBe(409);
    expect((await res.json()).details).toEqual({ alasan: "TIKET_DITUTUP" });
  });
});

describe("POST /tiket/[id]/status (R1)", () => {
  it("hanya menerima ke: SELESAI", async () => {
    const res = await POST_STATUS(post({ ke: "DIKABULKAN" }), ctx);
    expect(res.status).toBe(400);
    expect(mocks.status).not.toHaveBeenCalled();
  });
});

describe("POST /tiket", () => {
  it("laci PERMINTAAN ditolak pada R1", async () => {
    const res = await POST_TIKET(post({ ...BUAT_SAH, laci: "PERMINTAAN" }));
    expect(res.status).toBe(400);
    expect(mocks.buat).not.toHaveBeenCalled();
  });
});

describe("POST /tiket/[id]/dibaca", () => {
  it("204 tanpa body, hanya meneruskan userId dan tiketId", async () => {
    mocks.dibaca.mockResolvedValueOnce(ok(undefined));
    const res = await POST_DIBACA(post({}), ctx);
    expect(res.status).toBe(204);
    expect(mocks.dibaca).toHaveBeenCalledWith({ userId: "user-1", tiketId: ID });
  });

  it("tanpa sesi 401 dan 404 bila tidak berhak", async () => {
    mocks.requireSession.mockRejectedValueOnce(new AuthenticationError());
    expect((await POST_DIBACA(post({}), ctx)).status).toBe(401);
    mocks.dibaca.mockResolvedValueOnce(err(new NotFoundError("Tiket tidak ditemukan")));
    expect((await POST_DIBACA(post({}), ctx)).status).toBe(404);
  });
});

describe("GET /pemberitahuan", () => {
  const ringkasan = { items: [{ key: "k", label: "1 tiket", count: 1, href: "/layanan" }], total: 1 };

  it("200 dengan data ringkasan", async () => {
    mocks.ringkasan.mockResolvedValueOnce(ok(ringkasan));
    const res = await GET_PEMBERITAHUAN();
    expect(res.status).toBe(200);
    expect((await res.json()).data).toEqual(ringkasan);
    expect(mocks.ringkasan).toHaveBeenCalledWith({ userId: "user-1" });
  });

  it("tanpa sesi: 401", async () => {
    mocks.requireSession.mockRejectedValueOnce(new AuthenticationError());
    expect((await GET_PEMBERITAHUAN()).status).toBe(401);
  });
});

describe("berkas route layanan", () => {
  const berkas = [
    "tiket/route.ts",
    "tiket/[id]/balasan/route.ts",
    "tiket/[id]/status/route.ts",
    "tiket/[id]/dibaca/route.ts",
    "pemberitahuan/route.ts",
  ];
  it("tidak mengimpor NextResponse dan tidak meneruskan peran", () => {
    for (const f of berkas) {
      const isi = readFileSync(
        path.resolve(__dirname, "../src/app/api/v1/layanan", f),
        "utf8",
      );
      expect(isi, f).not.toMatch(/NextResponse/);
      expect(isi, f).not.toMatch(/role\s*:/);
    }
  });
});
