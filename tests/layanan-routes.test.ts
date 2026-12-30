import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "bun:test";
import { hoisted } from "./helpers/bun-compat";
import { NextRequest } from "next/server";
import {
  AuthenticationError,
  AuthorizationError,
  ConflictError,
  NotFoundError,
} from "../src/core/errors/domain-error";
import { err, ok } from "../src/shared-kernel/result";
import { MIME_DOCX } from "../src/shared/utils/lampiran";
import { buatDocx } from "./helpers/zip";

const mocks = hoisted(() => ({
  requireSession: vi.fn(),
  buat: vi.fn(),
  balas: vi.fn(),
  status: vi.fn(),
  dibaca: vi.fn(),
  ringkasan: vi.fn(),
  unduh: vi.fn(),
  buka: vi.fn(),
  ubahSurat: vi.fn(),
  kirimWa: vi.fn(),
}));

vi.mock("@/shared/lib/authz", () => ({ requireSession: mocks.requireSession }));
vi.mock("@/application/composition/layanan", () => ({
  resolveBuatTiketUseCase: () => ({ execute: mocks.buat }),
  resolveBalasTiketUseCase: () => ({ execute: mocks.balas }),
  resolveUbahStatusTiketUseCase: () => ({ execute: mocks.status }),
  resolveTandaiTiketDibacaUseCase: () => ({ execute: mocks.dibaca }),
  resolveRingkasanPemberitahuanLayananUseCase: () => ({ execute: mocks.ringkasan }),
  resolveAmbilLampiranUseCase: () => ({ execute: mocks.unduh }),
  resolveBukaPermintaanDariKonsultasiUseCase: () => ({ execute: mocks.buka }),
  resolveUbahSuratTugasUseCase: () => ({ execute: mocks.ubahSurat }),
}));

vi.mock("@/interface-adapters/http/kirim-pesan-wa", () => ({ kirimPesanWaDiLatar: mocks.kirimWa }));

import { POST as POST_TIKET } from "../src/app/api/v1/layanan/tiket/route";
import { POST as POST_BALASAN } from "../src/app/api/v1/layanan/tiket/[id]/balasan/route";
import { POST as POST_STATUS } from "../src/app/api/v1/layanan/tiket/[id]/status/route";
import { POST as POST_DIBACA } from "../src/app/api/v1/layanan/tiket/[id]/dibaca/route";
import { GET as GET_PEMBERITAHUAN } from "../src/app/api/v1/layanan/pemberitahuan/route";
import { POST as POST_PERMINTAAN } from "../src/app/api/v1/layanan/tiket/[id]/permintaan/route";
import { GET as GET_LAMPIRAN } from "../src/app/api/v1/layanan/tiket/[id]/lampiran/[lampiranId]/route";

import { PATCH as PATCH_SURAT } from "../src/app/api/v1/layanan/tiket/[id]/surat-tugas/route";
import { isianSurat } from "./helpers/surat-tugas-fixture";

const ID = "11111111-1111-4111-8111-111111111111";
const ctx = { params: Promise.resolve({ id: ID }) };

function post(body: unknown, mentah = false) {
  return new NextRequest("http://localhost/api/v1/layanan/x", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: mentah ? (body as string) : JSON.stringify(body),
  });
}

const PDF = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31]);
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

/** multipart/form-data seperti dikirim form. `mentah`: badan teks yang bukan multipart. */
function form(body: unknown, mentah = false, berkas: File[] = []) {
  if (mentah) {
    return new NextRequest("http://localhost/api/v1/layanan/x", {
      method: "POST",
      headers: { "content-type": "text/plain" },
      body: body as string,
    });
  }
  const fd = new FormData();
  for (const [k, v] of Object.entries(body as Record<string, unknown>)) fd.append(k, String(v));
  for (const f of berkas) fd.append("lampiran", f);
  return new NextRequest("http://localhost/api/v1/layanan/x", { method: "POST", body: fd });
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

const BUKA_SAH = {
  jenisPermintaan: "PERUBAHAN_DATA",
  kategoriPerubahanData: "PRESENSI",
  judul: "Perbaikan presensi",
  uraian: "Dinas luar.",
};

const KASUS: Kasus[] = [
  {
    nama: "POST /tiket",
    panggil: (b, m) => POST_TIKET(form(b, m)),
    mock: mocks.buat,
    body: BUAT_SAH,
    suksesStatus: 201,
    suksesValue: { id: ID },
    argumen: { userId: "user-1", ...BUAT_SAH, lampiran: [] },
  },
  {
    nama: "POST /tiket/[id]/balasan",
    panggil: (b, m) => POST_BALASAN(form(b, m), ctx),
    mock: mocks.balas,
    body: { isi: "Terima kasih" },
    suksesStatus: 201,
    suksesValue: { id: "entri-1" },
    argumen: { userId: "user-1", tiketId: ID, isi: "Terima kasih", lampiran: [] },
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
  {
    nama: "POST /tiket/[id]/permintaan",
    panggil: (b, m) => POST_PERMINTAAN(post(b, m), ctx),
    mock: mocks.buka,
    body: BUKA_SAH,
    suksesStatus: 201,
    suksesValue: { id: ID },
    argumen: { userId: "user-1", tiketId: ID, ...BUKA_SAH },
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

  it("body tidak dapat diparse: 400 VALIDATION_ERROR", async () => {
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

describe("WhatsApp ke pemilik", () => {
  it("dipicu setelah balasan dan perubahan status berhasil, tidak saat ditolak", async () => {
    mocks.balas.mockResolvedValueOnce(ok({ id: "entri-1" })).mockResolvedValueOnce(err(new ConflictError("Tiket sudah ditutup")));
    mocks.status.mockResolvedValueOnce(ok({ status: "SELESAI" }));
    await POST_BALASAN(form({ isi: "x" }), ctx);
    await POST_STATUS(post({ ke: "SELESAI" }), ctx);
    expect(mocks.kirimWa).toHaveBeenCalledTimes(2);
    await POST_BALASAN(form({ isi: "x" }), ctx);
    expect(mocks.kirimWa).toHaveBeenCalledTimes(2);
  });
});

describe("POST /tiket/[id]/status", () => {
  it("menerima status akhir R2 dan menolak TERBUKA", async () => {
    mocks.status.mockResolvedValue(ok({ status: "DITERUSKAN" }));
    const res = await POST_STATUS(post({ ke: "DITERUSKAN", catatan: "Ke Kepala" }), ctx);
    expect(res.status).toBe(200);
    expect(mocks.status).toHaveBeenCalledWith({
      userId: "user-1",
      tiketId: ID,
      ke: "DITERUSKAN",
      catatan: "Ke Kepala",
    });
    expect((await POST_STATUS(post({ ke: "TERBUKA" }), ctx)).status).toBe(400);
  });
});

describe("POST /tiket", () => {
  it("laci PERMINTAAN tanpa jenis ditolak", async () => {
    const res = await POST_TIKET(form({ ...BUAT_SAH, laci: "PERMINTAAN" }));
    expect(res.status).toBe(400);
    expect(mocks.buat).not.toHaveBeenCalled();
  });

  it("permintaan PERUBAHAN_DATA lewat multipart diteruskan dengan kategori", async () => {
    mocks.buat.mockResolvedValue(ok({ id: ID }));
    const body = {
      ...BUAT_SAH,
      laci: "PERMINTAAN",
      jenisPermintaan: "PERUBAHAN_DATA",
      kategoriPerubahanData: "DATA_KEPEGAWAIAN",
    };
    expect((await POST_TIKET(form(body))).status).toBe(201);
    expect(mocks.buat).toHaveBeenCalledWith({ userId: "user-1", ...body, lampiran: [] });
    const cuti = { ...body, jenisPermintaan: "CUTI_IZIN" };
    expect((await POST_TIKET(form(cuti))).status).toBe(400);
  });

  it("kirimKeProvinsi hanya 'true'/'false'; nilai lain 400", async () => {
    mocks.buat.mockResolvedValue(ok({ id: ID }));
    await POST_TIKET(form({ ...BUAT_SAH, kirimKeProvinsi: "true" }));
    expect(mocks.buat.mock.calls[0][0].kirimKeProvinsi).toBe(true);
    expect((await POST_TIKET(form({ ...BUAT_SAH, kirimKeProvinsi: "ya" }))).status).toBe(400);
    const tanpa = { laci: BUAT_SAH.laci, judul: BUAT_SAH.judul, uraian: BUAT_SAH.uraian };
    expect((await POST_TIKET(form(tanpa))).status).toBe(400);
    expect(mocks.buat).toHaveBeenCalledTimes(1);
  });
});

describe("lampiran pada POST /tiket dan /balasan (R4)", () => {
  const berkas = (isi: Uint8Array, nama: string) => new File([new Uint8Array(isi)], nama);

  it("meneruskan lampiran tervalidasi: tipe dari isi, nama dibersihkan, sha256", async () => {
    mocks.buat.mockResolvedValueOnce(ok({ id: ID }));
    const res = await POST_TIKET(
      form({ ...BUAT_SAH, uraian: "" }, false, [berkas(PDF, "../sk.pdf"), berkas(PNG, "foto.pdf")]),
    );
    expect(res.status).toBe(201);
    const { uraian, lampiran } = mocks.buat.mock.calls[0][0];
    expect(uraian).toBeNull();
    expect(lampiran.map((l: { namaTampil: string; mimeType: string; ukuran: number }) => [l.namaTampil, l.mimeType, l.ukuran])).toEqual([
      ["sk.pdf", "application/pdf", PDF.length],
      ["foto.png", "image/png", PNG.length],
    ]);
    expect(lampiran[0].sha256).toBe(createHash("sha256").update(PDF).digest("hex"));
    expect(Array.from(lampiran[0].isi)).toEqual(Array.from(PDF));
  });

  it("DOCX sah diterima sebagai MIME DOCX; .docm berekstensi .docx ditolak", async () => {
    mocks.buat.mockResolvedValueOnce(ok({ id: ID }));
    const sah = await POST_TIKET(form({ ...BUAT_SAH, uraian: "" }, false, [berkas(buatDocx(), "usulan.docx")]));
    expect(sah.status).toBe(201);
    expect(mocks.buat.mock.calls.at(-1)?.[0].lampiran[0].mimeType).toBe(MIME_DOCX);
    const docm = buatDocx([], "application/vnd.ms-word.document.macroEnabled.main+xml");
    const res = await POST_TIKET(form({ ...BUAT_SAH, uraian: "" }, false, [berkas(docm, "makro.docx")]));
    expect(res.status).toBe(400);
    expect((await res.json()).details).toEqual({ alasan: "LAMPIRAN_TIPE_TIDAK_DIIZINKAN" });
  });

  it("4 berkas: 400 LAMPIRAN_TERLALU_BANYAK tanpa memanggil use case", async () => {
    const empat = Array.from({ length: 4 }, (_, i) => berkas(PDF, `${i}.pdf`));
    const res = await POST_BALASAN(form({ isi: "x" }, false, empat), ctx);
    expect(res.status).toBe(400);
    expect((await res.json()).details).toEqual({ alasan: "LAMPIRAN_TERLALU_BANYAK" });
    expect(mocks.balas).not.toHaveBeenCalled();
  });

  it("tipe tidak diizinkan: 400 tanpa menyebut nama berkas", async () => {
    const res = await POST_BALASAN(
      form({ isi: "x" }, false, [berkas(new TextEncoder().encode("<svg/>"), "rahasia-NIP.pdf")]),
      ctx,
    );
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.details).toEqual({ alasan: "LAMPIRAN_TIPE_TIDAK_DIIZINKAN" });
    expect(JSON.stringify(json)).not.toContain("rahasia");
    expect(mocks.balas).not.toHaveBeenCalled();
  });

  it("berkas kosong: 400 LAMPIRAN_KOSONG", async () => {
    const res = await POST_BALASAN(form({ isi: "x" }, false, [berkas(new Uint8Array(), "a.pdf")]), ctx);
    expect((await res.json()).details).toEqual({ alasan: "LAMPIRAN_KOSONG" });
  });

  it("Content-Length melebihi 16 MB ditolak sebelum badan dibaca", async () => {
    const req = form({ isi: "x" });
    req.headers.set("content-length", String(16 * 1024 * 1024 + 1));
    const res = await POST_BALASAN(req, ctx);
    expect(res.status).toBe(400);
    expect((await res.json()).details).toEqual({ alasan: "LAMPIRAN_TERLALU_BESAR" });
  });

  it("berkas pada bidang selain lampiran dan teks pada bidang lampiran: 400", async () => {
    const fd = new FormData();
    fd.append("isi", berkas(PDF, "a.pdf"));
    const res1 = await POST_BALASAN(new NextRequest("http://localhost/x", { method: "POST", body: fd }), ctx);
    expect(res1.status).toBe(400);
    const res2 = await POST_BALASAN(form({ isi: "x", lampiran: "bukan berkas" }), ctx);
    expect(res2.status).toBe(400);
    expect(mocks.balas).not.toHaveBeenCalled();
  });
});

describe("GET /tiket/[id]/lampiran/[lampiranId]", () => {
  const ctxL = { params: Promise.resolve({ id: ID, lampiranId: "lamp-1" }) };
  const get = () => GET_LAMPIRAN(new NextRequest("http://localhost/x"), ctxL);

  it("200 biner dengan header aman; tipe dari kolom mimeType", async () => {
    mocks.unduh.mockResolvedValueOnce(
      ok({ id: "lamp-1", namaTampil: "SK \"naik\" pangkat é.pdf", mimeType: "application/pdf", ukuran: PDF.length, isi: PDF }),
    );
    const res = await get();
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("application/pdf");
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    expect(res.headers.get("content-disposition")).toBe(
      `attachment; filename="SK _naik_ pangkat _.pdf"; filename*=UTF-8''SK%20%22naik%22%20pangkat%20%C3%A9.pdf`,
    );
    expect(Array.from(new Uint8Array(await res.arrayBuffer()))).toEqual(Array.from(PDF));
    expect(mocks.unduh).toHaveBeenCalledWith({ userId: "user-1", tiketId: ID, lampiranId: "lamp-1" });
  });

  const getInline = (q: string) =>
    GET_LAMPIRAN(new NextRequest(`http://localhost/x?disposisi=${q}`), ctxL);
  const lampiran = (mimeType: string, namaTampil: string) =>
    ok({ id: "lamp-1", namaTampil, mimeType, ukuran: PDF.length, isi: PDF });

  it("?disposisi=inline: PDF dan gambar tampil inline; gambar diberi CSP sandbox", async () => {
    mocks.unduh.mockResolvedValueOnce(lampiran("application/pdf", "sk.pdf"));
    const pdf = await getInline("inline");
    expect(pdf.headers.get("content-disposition")).toMatch(/^inline; /);
    expect(pdf.headers.get("x-content-type-options")).toBe("nosniff");
    mocks.unduh.mockResolvedValueOnce(lampiran("image/png", "scan.png"));
    const png = await getInline("inline");
    expect(png.headers.get("content-disposition")).toMatch(/^inline; /);
    expect(png.headers.get("content-security-policy")).toContain("sandbox");
  });

  it("DOCX dan nilai tak dikenal tetap attachment, tanpa galat 400", async () => {
    mocks.unduh.mockResolvedValueOnce(lampiran(MIME_DOCX, "usulan.docx"));
    const docx = await getInline("inline");
    expect(docx.status).toBe(200);
    expect(docx.headers.get("content-disposition")).toMatch(/^attachment; /);
    mocks.unduh.mockResolvedValueOnce(lampiran("application/pdf", "sk.pdf"));
    const aneh = await getInline("<script>");
    expect(aneh.status).toBe(200);
    expect(aneh.headers.get("content-disposition")).toMatch(/^attachment; /);
  });

  it("inline tidak melewati 404 seragam bagi yang tidak berhak", async () => {
    mocks.unduh.mockResolvedValueOnce(err(new NotFoundError("Tiket tidak ditemukan")));
    expect((await getInline("inline")).status).toBe(404);
  });

  it("tanpa sesi 401; tidak berhak 404", async () => {
    mocks.requireSession.mockRejectedValueOnce(new AuthenticationError());
    expect((await get()).status).toBe(401);
    mocks.unduh.mockResolvedValueOnce(err(new NotFoundError("Tiket tidak ditemukan")));
    expect((await get()).status).toBe(404);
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
    "tiket/[id]/permintaan/route.ts",
    "tiket/[id]/dibaca/route.ts",
    "tiket/[id]/surat-tugas/final/route.ts",
    "tiket/[id]/lampiran/[lampiranId]/route.ts",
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

describe("surat tugas: POST tiket dan PATCH data", () => {
  const BUAT_SURAT = { laci: "PERMINTAAN", jenisPermintaan: "SURAT_TUGAS", kirimKeProvinsi: false };
  const patch = (body: unknown) =>
    PATCH_SURAT(
      new NextRequest("http://localhost/api/v1/layanan/x", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: typeof body === "string" ? body : JSON.stringify(body),
      }),
      ctx,
    );

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireSession.mockResolvedValue({ user: { id: "user-sesi" } });
    mocks.buat.mockResolvedValue(ok({ id: ID }));
    mocks.ubahSurat.mockResolvedValue(ok({ id: ID }));
  });

  it("POST: bidang suratTugas berupa JSON, divalidasi schema yang sama dengan form", async () => {
    const res = await POST_TIKET(form({ ...BUAT_SURAT, suratTugas: JSON.stringify(isianSurat()) }));
    expect(res.status).toBe(201);
    expect(mocks.buat).toHaveBeenCalledWith(
      expect.objectContaining({ userId: "user-sesi", jenisPermintaan: "SURAT_TUGAS", suratTugas: isianSurat() }),
    );
  });

  it("POST: JSON rusak, aturan dilanggar, atau suratTugas hilang → 400 tanpa use case", async () => {
    for (const suratTugas of ["{rusak", JSON.stringify(isianSurat({ penerima: [] })), undefined]) {
      const res = await POST_TIKET(form(suratTugas === undefined ? BUAT_SURAT : { ...BUAT_SURAT, suratTugas }));
      expect(res.status).toBe(400);
    }
    expect(mocks.buat).not.toHaveBeenCalled();
  });

  it("PATCH: meneruskan hanya id sesi dan id tiket", async () => {
    const res = await patch(isianSurat());
    expect(res.status).toBe(200);
    expect(mocks.ubahSurat).toHaveBeenCalledWith({ userId: "user-sesi", tiketId: ID, suratTugas: isianSurat() });
  });

  it("PATCH: tanpa sesi 401; badan tidak sah 400; use case tidak dipanggil", async () => {
    expect((await patch("{rusak")).status).toBe(400);
    expect((await patch({ ...isianSurat(), menimbang: "sisipan" })).status).toBe(400);
    mocks.requireSession.mockRejectedValue(new AuthenticationError("Belum masuk"));
    expect((await patch(isianSurat())).status).toBe(401);
    expect(mocks.ubahSurat).not.toHaveBeenCalled();
  });

  it("PATCH: galat use case dipetakan (403, 404, 409)", async () => {
    for (const [galat, status] of [
      [new AuthorizationError("x"), 403],
      [new NotFoundError("x"), 404],
      [new ConflictError("x"), 409],
    ] as const) {
      mocks.ubahSurat.mockResolvedValue(err(galat));
      expect((await patch(isianSurat())).status).toBe(status);
    }
  });
});
