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
import { err, ok } from "../src/shared-kernel/result";

const mocks = hoisted(() => ({ requireSession: vi.fn(), unggah: vi.fn(), ubahStatus: vi.fn(), kirimWa: vi.fn() }));

vi.mock("@/shared/lib/authz", () => ({ requireSession: mocks.requireSession }));
vi.mock("@/application/composition/layanan", () => ({
  resolveUnggahNaskahFinalUseCase: () => ({ execute: mocks.unggah }),
  resolveUbahStatusTiketUseCase: () => ({ execute: mocks.ubahStatus }),
}));

vi.mock("@/interface-adapters/http/kirim-pesan-wa", () => ({ kirimPesanWaDiLatar: mocks.kirimWa }));

import { UbahStatusTiket } from "../src/core/use-cases/layanan/UbahStatusTiket";
import { POST as POST_STATUS } from "../src/app/api/v1/layanan/tiket/[id]/status/route";
import {
  KAB,
  KONTEKS_KAB_TERBUKA,
  buatFakeGerbangQuery,
  buatFakePembacaQuery,
  buatFakeTiketStore,
  jam,
  pembaca,
  tiketFake,
} from "./helpers/layanan-fakes";
import { POST } from "../src/app/api/v1/layanan/tiket/[id]/surat-tugas/final/route";

const ID = "11111111-1111-4111-8111-111111111111";
const ctx = { params: Promise.resolve({ id: ID }) };
const PDF = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37]);

const kirim = (berkas: Array<[string, Uint8Array | string]> = [["lampiran", PDF]], nama = "final.pdf") => {
  const fd = new FormData();
  for (const [k, v] of berkas) fd.append(k, typeof v === "string" ? v : new File([v as BlobPart], nama));
  return new NextRequest("http://localhost/api/v1/layanan/tiket/x/surat-tugas/final", { method: "POST", body: fd });
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requireSession.mockResolvedValue({ user: { id: "user-sesi" } });
  mocks.unggah.mockResolvedValue(ok({ id: ID }));
});

describe("POST surat-tugas/final", () => {
  it("satu PDF: 201, use case menerima id sesi, id tiket, dan berkas ber-hash", async () => {
    const res = await POST(kirim(), ctx);
    expect(res.status).toBe(201);
    expect(mocks.kirimWa).toHaveBeenCalledTimes(1);
    const arg = mocks.unggah.mock.calls[0]![0];
    expect(arg.userId).toBe("user-sesi");
    expect(arg.tiketId).toBe(ID);
    expect(arg.lampiran).toHaveLength(1);
    expect(arg.lampiran[0].mimeType).toBe("application/pdf");
    expect(arg.lampiran[0].sha256).toMatch(/^[0-9a-f]{64}$/);
  });

  it("bukan PDF atau berkas tidak sah: 400 tanpa memanggil use case", async () => {
    const teks = new TextEncoder().encode("bukan pdf walau bernama final.pdf");
    expect((await POST(kirim([["lampiran", teks]]), ctx)).status).toBe(400);
    expect((await POST(kirim([["lampiran", new Uint8Array()]]), ctx)).status).toBe(400);
    expect((await POST(kirim([["lampiran", new Uint8Array(5 * 1024 * 1024 + 1).fill(0x25)]]), ctx)).status).toBe(400);
    expect((await POST(kirim([["lain", PDF]]), ctx)).status).toBe(400); // berkas pada bidang lain
    expect((await POST(kirim([["lampiran", PDF], ["catatan", "teks"]]), ctx)).status).toBe(400); // bidang teks liar
    expect(mocks.unggah).not.toHaveBeenCalled();
  });

  it("galat use case dipetakan: bukan PDF/jumlah 400, belum dikunci 409, peran salah 403, tersembunyi 404", async () => {
    const kasus: Array<[Parameters<typeof err>[0], number]> = [
      [new ValidationError("Naskah final harus tepat satu berkas PDF.", { alasan: "NASKAH_FINAL_HARUS_PDF" }), 400],
      [new ConflictError("Naskah belum siap ditandatangani", { alasan: "BELUM_DIKUNCI" }), 409],
      [new ConflictError("Status tiket sudah berubah", { alasan: "STATUS_SUDAH_BERUBAH" }), 409],
      [new AuthorizationError("Hanya petugas penjawab", { alasan: "AKTOR" }), 403],
      [new NotFoundError("Tiket tidak ditemukan"), 404],
    ];
    for (const [galat, status] of kasus) {
      mocks.unggah.mockResolvedValueOnce(err(galat));
      expect((await POST(kirim(), ctx)).status).toBe(status);
    }
  });

  it("tanpa sesi: 401 dan use case tidak dipanggil", async () => {
    mocks.requireSession.mockRejectedValue(new AuthenticationError("Belum masuk"));
    expect((await POST(kirim(), ctx)).status).toBe(401);
    expect(mocks.unggah).not.toHaveBeenCalled();
  });

  it("badan bukan multipart: 400", async () => {
    const res = await POST(
      new NextRequest("http://localhost/x", { method: "POST", headers: { "content-type": "application/json" }, body: "{}" }),
      ctx,
    );
    expect(res.status).toBe(400);
    expect(mocks.unggah).not.toHaveBeenCalled();
  });
});

describe("route status generik tidak dapat mengabulkan surat tugas", () => {
  it("DIKABULKAN dari DIPROSES (terkunci atau tidak) ditolak dan tiket tidak berubah", async () => {
    const fake = buatFakeTiketStore([
      tiketFake({ id: ID, laci: "PERMINTAAN", jenisPermintaan: "SURAT_TUGAS", status: "DIPROSES", satkerId: KAB }),
    ]);
    const deps = {
      tiket: fake.store,
      pembaca: buatFakePembacaQuery({ "user-sesi": pembaca("user-sesi", KAB) }),
      // `user-sesi` adalah petugas penjawab, supaya penolakan bukan karena peran.
      gerbang: buatFakeGerbangQuery({
        [KAB]: { ...KONTEKS_KAB_TERBUKA, petugasLayanan: [{ pegawaiId: "user-sesi", berlaku: true }] },
      }),
      jam,
    };
    mocks.ubahStatus.mockImplementation((i) => new UbahStatusTiket(deps).execute(i));
    const res = await POST_STATUS(
      new NextRequest("http://localhost/x", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ke: "DIKABULKAN", catatan: "di mana saja" }),
      }),
      ctx,
    );
    expect(res.status).toBe(400);
    expect(fake.tulis).toHaveLength(0);
    expect(fake.tiket.get(ID)!.status).toBe("DIPROSES");
  });
});
