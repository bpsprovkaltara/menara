import { beforeEach, describe, expect, it, vi } from "bun:test";
import { hoisted } from "./helpers/bun-compat";
import { NextRequest } from "next/server";
import { AuthenticationError, NotFoundError } from "../src/core/errors/domain-error";
import { err, ok } from "../src/shared-kernel/result";

const mocks = hoisted(() => ({
  requireSession: vi.fn(),
  sunting: vi.fn(),
  siapkan: vi.fn(),
  buka: vi.fn(),
  unduh: vi.fn(),
}));

vi.mock("@/shared/lib/authz", () => ({ requireSession: mocks.requireSession }));
vi.mock("@/application/composition/layanan", () => ({
  resolveSuntingSuratTugasPetugasUseCase: () => ({ execute: mocks.sunting }),
  resolveSiapkanSuratTugasUseCase: () => ({ execute: mocks.siapkan }),
  resolveBukaKunciSuratTugasUseCase: () => ({ execute: mocks.buka }),
  resolveUnduhNaskahSuratTugasUseCase: () => ({ execute: mocks.unduh }),
}));

import { PATCH as PATCH_PETUGAS } from "../src/app/api/v1/layanan/tiket/[id]/surat-tugas/petugas/route";
import { DELETE as DELETE_KUNCI, POST as POST_KUNCI } from "../src/app/api/v1/layanan/tiket/[id]/surat-tugas/kunci/route";
import { GET as GET_DOCX } from "../src/app/api/v1/layanan/tiket/[id]/surat-tugas/docx/route";
import { isianSurat } from "./helpers/surat-tugas-fixture";

const ID = "11111111-1111-4111-8111-111111111111";
const ctx = { params: Promise.resolve({ id: ID }) };
const req = (method: string, body?: unknown) =>
  new NextRequest("http://localhost/api/v1/layanan/x", {
    method,
    headers: { "content-type": "application/json" },
    body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
  });

const SAH = {
  ...isianSurat(),
  menimbang: "menimbang",
  mengingat: ["mengingat"],
  nomor: "B-1/2026",
  tanggalSurat: "2026-12-10",
  penandatanganPegawaiId: null,
  penandatanganSebutan: null,
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requireSession.mockResolvedValue({ user: { id: "user-sesi" } });
  mocks.sunting.mockResolvedValue(ok({ id: ID }));
  mocks.siapkan.mockResolvedValue(ok({ id: ID }));
  mocks.buka.mockResolvedValue(ok({ id: ID }));
});

describe("PATCH surat-tugas/petugas", () => {
  it("meneruskan isian tervalidasi dan id sesi", async () => {
    const res = await PATCH_PETUGAS(req("PATCH", { ...SAH, nomor: "  B-1/2026 ", tanggalSurat: "" }), ctx);
    expect(res.status).toBe(200);
    expect(mocks.sunting).toHaveBeenCalledWith({
      userId: "user-sesi",
      tiketId: ID,
      isian: { ...SAH, tanggalSurat: null },
    });
  });

  it("badan tidak sah → 400 tanpa use case; tanpa sesi 401", async () => {
    for (const badan of [
      "{rusak",
      { ...SAH, menimbang: "" },
      { ...SAH, mengingat: "bukan larik" },
      { ...SAH, penandatanganSebutan: "Plh." }, // sebutan tanpa penandatangan
      { ...SAH, penandatanganSebutan: "Pjs." },
      { ...SAH, nomor: "x".repeat(101) },
      { ...SAH, sisipan: 1 },
    ]) {
      expect((await PATCH_PETUGAS(req("PATCH", badan), ctx)).status).toBe(400);
    }
    expect(mocks.sunting).not.toHaveBeenCalled();
    mocks.requireSession.mockRejectedValue(new AuthenticationError("Belum masuk"));
    expect((await PATCH_PETUGAS(req("PATCH", SAH), ctx)).status).toBe(401);
  });
});

describe("surat-tugas/kunci", () => {
  it("POST mengunci dan DELETE membuka, hanya dengan id sesi dan id tiket", async () => {
    expect((await POST_KUNCI(req("POST"), ctx)).status).toBe(200);
    expect(mocks.siapkan).toHaveBeenCalledWith({ userId: "user-sesi", tiketId: ID });
    expect((await DELETE_KUNCI(req("DELETE"), ctx)).status).toBe(200);
    expect(mocks.buka).toHaveBeenCalledWith({ userId: "user-sesi", tiketId: ID });
  });

  it("tanpa sesi 401 dan use case tidak dipanggil", async () => {
    mocks.requireSession.mockRejectedValue(new AuthenticationError("Belum masuk"));
    expect((await POST_KUNCI(req("POST"), ctx)).status).toBe(401);
    expect((await DELETE_KUNCI(req("DELETE"), ctx)).status).toBe(401);
    expect(mocks.siapkan).not.toHaveBeenCalled();
    expect(mocks.buka).not.toHaveBeenCalled();
  });
});

describe("GET surat-tugas/docx", () => {
  it("mengirim DOCX sebagai unduhan tanpa cache, dengan nama berkas tanpa nama orang", async () => {
    mocks.unduh.mockResolvedValue(
      ok({ isi: new Uint8Array([1, 2, 3]), namaTampil: "surat-tugas-11111111.docx", mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" }),
    );
    const res = await GET_DOCX(req("GET"), ctx);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("wordprocessingml.document");
    expect(res.headers.get("content-disposition")).toStartWith('attachment; filename="surat-tugas-11111111.docx"');
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    expect(mocks.unduh).toHaveBeenCalledWith({ userId: "user-sesi", tiketId: ID });
  });

  it("404 seragam diteruskan apa adanya; tanpa sesi 401", async () => {
    mocks.unduh.mockResolvedValue(err(new NotFoundError("Tiket tidak ditemukan")));
    const res = await GET_DOCX(req("GET"), ctx);
    expect(res.status).toBe(404);
    expect((await res.json()).error).toBe("Tiket tidak ditemukan");
    mocks.requireSession.mockRejectedValue(new AuthenticationError("Belum masuk"));
    expect((await GET_DOCX(req("GET"), ctx)).status).toBe(401);
  });
});
