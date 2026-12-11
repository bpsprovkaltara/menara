import { beforeEach, describe, expect, it, vi } from "bun:test";
import { hoisted } from "./helpers/bun-compat";
import { NextRequest } from "next/server";
import { AuthenticationError } from "../src/core/errors/domain-error";
import { PratinjauMitraSuratTugas } from "../src/core/use-cases/layanan/PratinjauMitraSuratTugas";
import { parseMitraWorkbook } from "../src/infrastructure/layanan/parse-mitra-workbook";
import { KOLOM_EKSPOR, PRIBADI_SINTETIS, barisMitra, bukuKerja } from "./helpers/mitra-workbook";

const mocks = hoisted(() => ({
  requireSession: vi.fn(),
  pegawaiId: vi.fn(),
}));
vi.mock("@/shared/lib/authz", () => ({ requireSession: mocks.requireSession }));
vi.mock("@/application/composition/layanan", () => ({
  // Use case asli dan parser asli; hanya pembaca akun yang diganti.
  resolvePratinjauMitraSuratTugasUseCase: () =>
    new PratinjauMitraSuratTugas(
      { pembaca: { muatPembaca: async () => ({ pegawaiId: mocks.pegawaiId() }) } } as never,
      parseMitraWorkbook,
    ),
}));
import { POST } from "../src/app/api/v1/layanan/surat-tugas/mitra/pratinjau/route";

function kirim(berkas: File | null) {
  const fd = new FormData();
  if (berkas) fd.append("file", berkas);
  return POST(new NextRequest("http://localhost/api/v1/layanan/surat-tugas/mitra/pratinjau", { method: "POST", body: fd }));
}
const xlsx = (isi: Buffer | Uint8Array, nama = "mitra.xlsx") => new File([new Uint8Array(isi)], nama);
const BUKU_SAH = bukuKerja([
  [...KOLOM_EKSPOR],
  barisMitra("Mitra Satu", "Petugas", "1001", "Diterima"),
  barisMitra("Mitra Dua", "Petugas", "1002", "Penawaran Kerja Dibatalkan"),
]);

describe("POST /layanan/surat-tugas/mitra/pratinjau", () => {
  beforeEach(() => {
    mocks.requireSession.mockReset().mockResolvedValue({ user: { id: "user-1" } });
    mocks.pegawaiId.mockReset().mockReturnValue("pegawai-1");
  });

  it("mengembalikan hanya nama, posisi, SOBAT ID, dan jumlah yang dilewati", async () => {
    const res = await kirim(xlsx(BUKU_SAH));
    expect(res.status).toBe(200);
    const teks = await res.text();
    expect(JSON.parse(teks)).toEqual({
      success: true,
      data: { rows: [{ nama: "Mitra Satu", posisi: "Petugas", sobatId: "1001" }], dilewati: 1 },
    });
    for (const nilai of PRIBADI_SINTETIS) expect(teks).not.toContain(nilai);
  });

  it("menerima .xls dan huruf besar pada ekstensi", async () => {
    expect((await kirim(xlsx(BUKU_SAH, "MITRA.XLSX"))).status).toBe(200);
  });

  it("401 tanpa sesi, sebelum berkas dibaca", async () => {
    mocks.requireSession.mockRejectedValue(new AuthenticationError());
    expect((await kirim(xlsx(BUKU_SAH))).status).toBe(401);
  });

  it("403 untuk akun tanpa pegawai, seperti membuat permintaan", async () => {
    mocks.pegawaiId.mockReturnValue(null);
    expect((await kirim(xlsx(BUKU_SAH))).status).toBe(403);
  });

  it("400 untuk ekstensi selain .xls/.xlsx", async () => {
    const res = await kirim(xlsx(BUKU_SAH, "mitra.csv"));
    expect(res.status).toBe(400);
    expect((await res.json()).code).toBe("VALIDATION_ERROR");
  });

  it("400 untuk berkas kosong dan tanpa berkas", async () => {
    expect((await kirim(xlsx(new Uint8Array()))).status).toBe(400);
    expect((await kirim(null)).status).toBe(400);
  });

  it("400 untuk berkas lebih dari 20 MB", async () => {
    const res = await kirim(xlsx(new Uint8Array(20 * 1024 * 1024 + 1)));
    expect(res.status).toBe(400);
    expect((await res.json()).error).toContain("20 MB");
  });

  it("400 HEADER_MITRA_TIDAK_DIKENALI bila judul kolom tidak ada", async () => {
    const res = await kirim(xlsx(bukuKerja([["Nama", "Jabatan"], ["Mitra Satu", "Petugas"]])));
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({
      code: "VALIDATION_ERROR",
      details: { alasan: "HEADER_MITRA_TIDAK_DIKENALI" },
    });
  });

  it("400 untuk arsip Excel rusak tanpa memuat isinya di galat", async () => {
    const res = await kirim(xlsx(Buffer.concat([Buffer.from("PK\x03\x04rahasia-sintetis"), Buffer.alloc(40, 7)])));
    const teks = await res.text();
    expect(res.status).toBe(400);
    expect(teks).not.toContain("rahasia-sintetis");
  });
});
