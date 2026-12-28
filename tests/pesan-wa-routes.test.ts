/** Webhook new-reminder (tanda tangan), cron kirim ulang (Bearer), dan halaman Super Admin. */
import { createHmac } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "bun:test";
import { hoisted } from "./helpers/bun-compat";
import { renderPage, searchParamsOf } from "./helpers/render-page";
import { NotFoundError } from "../src/core/errors/domain-error";
import { err, ok } from "../src/shared-kernel/result";

const mocks = hoisted(() => ({ catat: vi.fn(), kirim: vi.fn(), daftar: vi.fn(), peran: vi.fn() }));
vi.mock("@/shared/lib/authz", () => ({ requirePageRole: mocks.peran }));
vi.mock("@/application/composition/pesan-wa", () => ({
  resolveCatatHasilPesanWaUseCase: () => ({ execute: mocks.catat }),
  resolveKirimPesanWaUseCase: () => ({ execute: mocks.kirim }),
  resolveDaftarPesanWaGagalUseCase: () => ({ execute: mocks.daftar }),
}));

import { POST as WEBHOOK } from "../src/app/api/webhook/new-reminder/route";
import { POST as CRON } from "../src/app/api/cron/pesan-wa-tiket/route";
import { kirimPesanWaDiLatar } from "../src/interface-adapters/http/kirim-pesan-wa";
import PesanWaPage from "../src/app/(dashboard)/sistem/pesan-wa/page";

const SECRET = "whsec_uji";
const tandai = (body: string, secret = SECRET) => `sha256=${createHmac("sha256", secret).update(body).digest("hex")}`;
const kirim = (body: string, tanda?: string) =>
  WEBHOOK(new Request("http://x/api/webhook/new-reminder", { method: "POST", body, headers: tanda ? { "x-signature": tanda } : {} }));
const isi = (sebagian: object = {}) =>
  JSON.stringify({ id: "n1", phone: "6281234567890", status: "FAILED", error: "reachout_restricted", ...sebagian });

beforeEach(() => {
  vi.clearAllMocks();
  process.env.NEW_REMINDER_WEBHOOK_SECRET = SECRET;
  process.env.CRON_SECRET = "cron-uji";
  mocks.catat.mockResolvedValue(ok({ dicatat: true }));
  mocks.kirim.mockResolvedValue({ diproses: 2, diterima: 1 });
  mocks.daftar.mockResolvedValue({ dikonfigurasi: true, rows: [], total: 0 });
});
afterEach(() => {
  delete process.env.NEW_REMINDER_WEBHOOK_SECRET;
  delete process.env.CRON_SECRET;
});

describe("webhook new-reminder", () => {
  it("tanda tangan benar: dicatat tanpa nomor telepon", async () => {
    const res = await kirim(isi(), tandai(isi()));
    expect(res.status).toBe(200);
    expect(mocks.catat).toHaveBeenCalledWith({ notifikasiId: "n1", status: "FAILED", galat: "reachout_restricted" });
  });

  it("tanda tangan hilang, salah, dari secret lain, atau body diubah: 401", async () => {
    const lain = isi({ status: "SENT" });
    for (const [body, t] of [[isi(), undefined], [isi(), "sha256=00"], [isi(), tandai(isi(), "lain")], [lain, tandai(isi())]] as const) {
      expect((await kirim(body, t)).status).toBe(401);
    }
    expect(mocks.catat).not.toHaveBeenCalled();
  });

  it("secret kosong: selalu 401, juga untuk tanda tangan dari secret kosong", async () => {
    for (const s of [undefined, "", " "]) {
      if (s === undefined) delete process.env.NEW_REMINDER_WEBHOOK_SECRET;
      else process.env.NEW_REMINDER_WEBHOOK_SECRET = s;
      expect((await kirim(isi(), tandai(isi(), s ?? ""))).status).toBe(401);
    }
    expect(mocks.catat).not.toHaveBeenCalled();
  });

  it("body bertanda tangan tetapi tidak sah: 400; notifikasi tidak dikenal: 404", async () => {
    for (const b of ["bukan json", isi({ status: "QUEUED" }), isi({ id: "" })]) expect((await kirim(b, tandai(b))).status).toBe(400);
    mocks.catat.mockResolvedValue(err(new NotFoundError()));
    expect((await kirim(isi(), tandai(isi()))).status).toBe(404);
  });
});

it("webhook menolak badan yang terlalu besar sebelum dibaca", async () => {
  const besar = isi({ error: "x".repeat(20_000) });
  const req = new Request("http://x/api/webhook/new-reminder", {
    method: "POST", body: besar, headers: { "x-signature": tandai(besar), "content-length": String(besar.length) },
  });
  expect((await WEBHOOK(req)).status).toBe(400);
  expect(req.bodyUsed).toBe(false);
});

it("kirim di latar tidak melempar dan hanya mencatat nama galat", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  mocks.kirim.mockRejectedValue(new TypeError("gagal untuk 6281234567890"));
  kirimPesanWaDiLatar();
  await new Promise((r) => setTimeout(r, 0));
  expect(log.mock.calls).toEqual([["[pesan-wa] putaran kirim gagal:", "TypeError"]]);
  log.mockRestore();
});

describe("cron pesan-wa-tiket", () => {
  const cron = (auth?: string) =>
    CRON(new Request("http://x/api/cron/pesan-wa-tiket", { method: "POST", headers: auth ? { authorization: auth } : {} }));

  it("rahasia benar: menjalankan putaran kirim", async () => {
    expect((await (await cron("Bearer cron-uji")).json()).data).toEqual({ status: "SELESAI", diproses: 2, diterima: 1 });
  });
  it("rahasia salah atau kosong: 401", async () => {
    expect((await cron()).status).toBe(401);
    expect((await cron("Bearer salah")).status).toBe(401);
    expect(mocks.kirim).not.toHaveBeenCalled();
  });
  it("belum dikonfigurasi: dilewati", async () => {
    mocks.kirim.mockResolvedValue(null);
    expect((await (await cron("Bearer cron-uji")).json()).data.alasan).toBe("BELUM_DIKONFIGURASI");
  });
});

describe("/sistem/pesan-wa", () => {
  const halaman = () => renderPage(PesanWaPage, { searchParams: searchParamsOf({ page: "2" }) });

  it("hanya Super Admin, diperiksa sebelum membaca data", async () => {
    mocks.peran.mockRejectedValueOnce(new Error("NEXT_REDIRECT"));
    await expect(halaman()).rejects.toThrow("NEXT_REDIRECT");
    expect(mocks.peran).toHaveBeenCalledWith(["SUPER_ADMIN"]);
    expect(mocks.daftar).not.toHaveBeenCalled();
  });

  it("menampilkan tiket, penerima, dan alasan", async () => {
    mocks.daftar.mockResolvedValue({
      dikonfigurasi: true,
      total: 32,
      rows: [
        { id: "1", tiketId: "1a2b3c4d-x", pemilikNama: "Budi Uji", statusTiket: "DIPROSES", status: "GAGAL", alasan: "recipient_missing_phone", createdAt: new Date("2026-12-28T01:00:00Z") },
        { id: "2", tiketId: "5e6f7a8b-x", pemilikNama: "Sari Uji", statusTiket: null, status: "KEDALUWARSA", alasan: null, createdAt: new Date("2026-12-28T01:00:00Z") },
      ],
    });
    const html = await halaman();
    for (const t of ["#1a2b3c4d", "Budi Uji", "Status: Diproses", "belum punya nomor WhatsApp", "Balasan petugas", "batas waktu kirim", "WITA"]) {
      expect(html).toContain(t);
    }
    expect(html).not.toContain("belum dikonfigurasi");
    expect(mocks.daftar).toHaveBeenCalledWith({ page: 2, pageSize: 30 });
  });

  it("kosong dan belum dikonfigurasi", async () => {
    mocks.daftar.mockResolvedValue({ dikonfigurasi: false, rows: [], total: 0 });
    const html = await halaman();
    expect(html).toContain("belum dikonfigurasi");
    expect(html).toContain("Tidak ada pengiriman yang gagal.");
  });
});
