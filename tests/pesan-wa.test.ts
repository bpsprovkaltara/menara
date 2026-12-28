/** WhatsApp tiket layanan: isi pesan, putaran kirim, callback, dan klien new-reminder (tanpa DB). */
import { describe, expect, it } from "bun:test";
import type { HasilKirimNotifikasi, NotifikasiKeluar } from "@/core/repositories/IPengirimNotifikasi";
import type { IPesanWaStore, PesanWaDiambil } from "@/core/repositories/IPesanWaStore";
import { BATAS_KABAR_MS, cobaLagiSetelah, kodeAlasan, PERCOBAAN_MAKS, susunPesanTiket, UMUR_MAKS_MS } from "@/core/services/pesan-wa";
import type { StatusTiket } from "@/core/services/tiket-transisi";
import { CatatHasilPesanWa } from "@/core/use-cases/pesan-wa/CatatHasilPesanWa";
import { DaftarPesanWaGagal } from "@/core/use-cases/pesan-wa/DaftarPesanWaGagal";
import { KirimPesanWa } from "@/core/use-cases/pesan-wa/KirimPesanWa";
import { bacaKonfigurasiNewReminder, buatPengirimNotifikasiDariEnv } from "@/infrastructure/new-reminder/config";
import { NewReminderHttpClient } from "@/infrastructure/new-reminder/NewReminderHttpClient";
import { kodePendek, statusTiketLabel } from "@/shared/constants/layanan";
import { alasanPesanWa } from "@/shared/constants/pesan-wa";

const TIKET = "1a2b3c4d-0000-4000-8000-000000000000";

describe("isi pesan", () => {
  it("memuat nomor pendek, status dengan label layar, dan ajakan membuka Menara", () => {
    const semua: StatusTiket[] = ["TERBUKA", "DIPROSES", "SELESAI", "DIKABULKAN", "DITOLAK", "DITERUSKAN", "DIBATALKAN"];
    for (const s of semua) {
      expect(susunPesanTiket(TIKET, s)).toBe(
        `Status tiket layanan ${kodePendek(TIKET)}: ${statusTiketLabel(s)}. Silakan buka Menara untuk melihatnya.`,
      );
    }
    expect(susunPesanTiket(TIKET, null)).toBe(
      "Tiket layanan #1a2b3c4d sudah dibalas petugas. Silakan buka Menara untuk melihatnya.",
    );
  });

  it("jeda percobaan berlipat sampai satu jam", () => {
    const t0 = new Date(0);
    expect([0, 1, 5, 6, 20].map((n) => cobaLagiSetelah(n, t0).getTime() / 60_000)).toEqual([1, 2, 32, 60, 60]);
  });

  it("teks bebas tidak pernah menjadi alasan", () => {
    expect(kodeAlasan("recipient_missing_phone")).toBe("recipient_missing_phone");
    for (const g of ["Timed out for 6281234567890", "6281234567890", "", null, 1]) expect(kodeAlasan(g)).toBe("galat_lain");
  });

  it("alasan tampil sebagai kalimat", () => {
    expect(alasanPesanWa("unknown_user", "GAGAL")).toContain("belum dikenal");
    expect(alasanPesanWa("kode_baru", "GAGAL")).toBe("Galat lain (kode_baru)");
    expect(alasanPesanWa(null, "KEDALUWARSA")).toContain("batas waktu");
    expect(alasanPesanWa(null, "GAGAL")).toBe("Alasan tidak diketahui");
    expect(alasanPesanWa(null, "DITERIMA")).toContain("Belum ada kabar");
  });
});

const SEKARANG = new Date("2026-12-28T03:00:00Z");

function putaran(hasil: HasilKirimNotifikasi, percobaan = 1, jumlah = 1, sebagian: Partial<PesanWaDiambil> = {}) {
  const antre: PesanWaDiambil[] = Array.from({ length: jumlah }, (_, i) => ({
    id: `pesan-${i + 1}`, tiketId: TIKET, pemilikPegawaiId: "pemilik", statusTiket: null, percobaan, createdAt: SEKARANG, usang: false, ...sebagian,
  }));
  const terkirim: NotifikasiKeluar[] = [];
  const simpan: Parameters<IPesanWaStore["simpanHasilKirim"]>[] = [];
  const store = {
    ambilBerikutnya: async () => antre.shift() ?? null,
    simpanHasilKirim: async (...a: Parameters<IPesanWaStore["simpanHasilKirim"]>) => void simpan.push(a),
  } as unknown as IPesanWaStore;
  const pengirim = { kirim: async (n: NotifikasiKeluar) => (terkirim.push(n), hasil) };
  return { useCase: new KirimPesanWa(pengirim, store, () => SEKARANG), terkirim, simpan };
}

describe("KirimPesanWa", () => {
  it("diterima: menyimpan ID notifikasi; kunci idempotensi memakai ID baris", async () => {
    const { useCase, terkirim, simpan } = putaran({ jenis: "DITERIMA", notifikasiId: "n1", status: "QUEUED", alasan: null });
    expect(await useCase.execute()).toEqual({ diproses: 1, diterima: 1 });
    expect(terkirim[0]).toEqual({
      menaraPegawaiId: "pemilik",
      pesan: susunPesanTiket(TIKET, null),
      topik: "Layanan Kepegawaian",
      idempotencyKey: `menara:tiket:${TIKET}:pesan-1`,
    });
    expect(simpan).toEqual([["pesan-1", { status: "DITERIMA", notifikasiId: "n1", alasan: null }]]);
  });

  it("percobaan ulang yang ternyata sudah gagal di new-reminder langsung tercatat gagal", async () => {
    const { useCase, simpan } = putaran({ jenis: "DITERIMA", notifikasiId: "n1", status: "FAILED", alasan: "reachout_restricted" });
    await useCase.execute();
    expect(simpan[0][1]).toEqual({ status: "GAGAL", notifikasiId: "n1", alasan: "reachout_restricted" });
  });

  it("ditolak: gagal tanpa percobaan ulang", async () => {
    const { useCase, simpan } = putaran({ jenis: "DITOLAK", alasan: "recipient_missing_phone" });
    expect(await useCase.execute()).toEqual({ diproses: 1, diterima: 0 });
    expect(simpan[0][1]).toEqual({ status: "GAGAL", alasan: "recipient_missing_phone" });
  });

  it("gangguan: tetap menunggu, lalu gagal pada percobaan terakhir", async () => {
    const gangguan = { jenis: "COBA_LAGI", alasan: "gateway_tidak_terjangkau" } as const;
    const awal = putaran(gangguan, PERCOBAAN_MAKS - 1);
    await awal.useCase.execute();
    expect(awal.simpan[0][1].status).toBe("MENUNGGU");
    const akhir = putaran(gangguan, PERCOBAAN_MAKS);
    await akhir.useCase.execute();
    expect(akhir.simpan[0][1].status).toBe("GAGAL");
  });

  it("satu putaran dibatasi 50 pesan", async () => {
    const { useCase } = putaran({ jenis: "DITOLAK", alasan: "unknown_user" }, 1, 60);
    expect((await useCase.execute())?.diproses).toBe(50);
  });

  it("gangguan menghentikan putaran supaya percobaan pesan lain tidak habis; unknown_user tidak", async () => {
    const mati = putaran({ jenis: "COBA_LAGI", alasan: "gateway_tidak_terjangkau" }, 1, 3);
    expect((await mati.useCase.execute())?.diproses).toBe(1);
    const asing = putaran({ jenis: "COBA_LAGI", alasan: "unknown_user" }, 1, 3);
    expect((await asing.useCase.execute())?.diproses).toBe(3);
    expect(asing.simpan.every(([, h]) => h.status === "MENUNGGU")).toBe(true);
  });

  it("kabar usang diganti dan kabar lebih dari 24 jam kedaluwarsa, keduanya tanpa dikirim", async () => {
    const diterima = { jenis: "DITERIMA", notifikasiId: "n1", status: "QUEUED", alasan: null } as const;
    const usang = putaran(diterima, 2, 1, { usang: true });
    await usang.useCase.execute();
    const tua = putaran(diterima, 1, 1, { createdAt: new Date(SEKARANG.getTime() - UMUR_MAKS_MS - 1) });
    await tua.useCase.execute();
    expect([usang.simpan[0][1].status, tua.simpan[0][1].status]).toEqual(["DIGANTI", "KEDALUWARSA"]);
    expect([...usang.terkirim, ...tua.terkirim]).toEqual([]);
  });

  it("belum dikonfigurasi: tidak menyentuh antrean", async () => {
    const store = { ambilBerikutnya: () => { throw new Error("tidak boleh dipanggil"); } } as unknown as IPesanWaStore;
    expect(await new KirimPesanWa(null, store).execute()).toBeNull();
  });
});

describe("DaftarPesanWaGagal", () => {
  it("menerjemahkan halaman dan batas tanpa kabar satu jam", async () => {
    let filter: Parameters<IPesanWaStore["daftarGagal"]>[0] | undefined;
    const store = { daftarGagal: async (f: typeof filter) => ((filter = f), { rows: [], total: 0 }) } as unknown as IPesanWaStore;
    expect(await new DaftarPesanWaGagal(store, true).execute({ page: 3, pageSize: 30 })).toEqual({ dikonfigurasi: true, rows: [], total: 0 });
    expect(filter).toMatchObject({ skip: 60, take: 30 });
    expect(Math.abs(Date.now() - BATAS_KABAR_MS - filter!.tanpaKabarSejak.getTime())).toBeLessThan(5_000);
  });
});

describe("CatatHasilPesanWa", () => {
  it("memetakan status dan menyaring galat; ID tidak dikenal menjadi NOT_FOUND", async () => {
    const panggilan: unknown[][] = [];
    const store = { catatCallback: async (...a: unknown[]) => (panggilan.push(a), a[0] === "n1") } as unknown as IPesanWaStore;
    const useCase = new CatatHasilPesanWa(store);
    expect((await useCase.execute({ notifikasiId: "n1", status: "SENT", galat: null })).ok).toBe(true);
    await useCase.execute({ notifikasiId: "n1", status: "FAILED", galat: "gagal ke 6281234567890" });
    await useCase.execute({ notifikasiId: "n1", status: "EXPIRED", galat: "sla_expired" });
    expect(panggilan).toEqual([["n1", "TERKIRIM", null], ["n1", "GAGAL", "galat_lain"], ["n1", "KEDALUWARSA", "sla_expired"]]);
    const asing = await useCase.execute({ notifikasiId: "x", status: "SENT", galat: null });
    expect(!asing.ok && asing.error.code).toBe("NOT_FOUND");
  });
});

const ENV = { NEW_REMINDER_BASE_URL: "https://wa.example", NEW_REMINDER_API_KEY: "nrk_x", NEW_REMINDER_WEBHOOK_SECRET: "whsec_x" };

describe("konfigurasi", () => {
  it("lengkap dan https: aktif; satu kosong atau cleartext: mati", () => {
    expect(bacaKonfigurasiNewReminder(ENV)).toEqual({ baseUrl: "https://wa.example", apiKey: "nrk_x" });
    expect(buatPengirimNotifikasiDariEnv(ENV)).toBeInstanceOf(NewReminderHttpClient);
    for (const k of Object.keys(ENV)) expect(buatPengirimNotifikasiDariEnv({ ...ENV, [k]: " " })).toBeNull();
    expect(bacaKonfigurasiNewReminder({ ...ENV, NEW_REMINDER_BASE_URL: "http://wa.example" })).toBeNull();
  });
});

describe("NewReminderHttpClient", () => {
  const n = { menaraPegawaiId: "p1", pesan: "halo", topik: "T", idempotencyKey: "k" };
  const kirim = (balas: () => Response | Promise<Response>, rekam?: (url: string, init: RequestInit) => void) =>
    new NewReminderHttpClient({
      baseUrl: "https://wa.example",
      apiKey: "nrk_x",
      fetchImpl: (async (u: URL, i: RequestInit) => (rekam?.(String(u), i), balas())) as unknown as typeof fetch,
    }).kirim(n);

  it("mengirim penerima sebagai menaraPegawaiId dengan Bearer, tanpa mengikuti redirect", async () => {
    let url = "";
    let init: RequestInit = {};
    const hasil = await kirim(
      () => Response.json({ ok: true, notification: { id: "n1", status: "QUEUED", lastError: null, phone: "62811" } }),
      (u, i) => ((url = u), (init = i)),
    );
    expect(hasil).toEqual({ jenis: "DITERIMA", notifikasiId: "n1", status: "QUEUED", alasan: null });
    expect(url).toBe("https://wa.example/api/v1/notifications");
    expect(init.redirect).toBe("error");
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer nrk_x");
    expect(JSON.parse(init.body as string)).toEqual({
      recipient: { menaraPegawaiId: "p1" }, message: "halo", topic: "T", priority: "urgent", idempotencyKey: "k",
    });
  });

  it("percobaan ulang yang menemukan kegagalan membawa alasannya", async () => {
    const hasil = await kirim(() => Response.json({ notification: { id: "n1", status: "FAILED", lastError: "reachout_restricted" } }));
    expect(hasil).toEqual({ jenis: "DITERIMA", notifikasiId: "n1", status: "FAILED", alasan: "reachout_restricted" });
  });

  it.each([
    [400, "recipient_missing_phone", { jenis: "DITOLAK", alasan: "recipient_missing_phone" }],
    [400, "unknown_user", { jenis: "COBA_LAGI", alasan: "unknown_user" }],
    [401, "invalid_api_key", { jenis: "COBA_LAGI", alasan: "invalid_api_key" }],
    [429, "rate_limited", { jenis: "COBA_LAGI", alasan: "rate_limited" }],
    [503, "enqueue_failed", { jenis: "COBA_LAGI", alasan: "enqueue_failed" }],
  ] as const)("HTTP %i %s", async (status, error, harapan) => {
    expect(await kirim(() => Response.json({ error }, { status }))).toEqual(harapan);
  });

  it("jaringan putus, HTML, dan bentuk asing: dicoba lagi", async () => {
    expect((await kirim(() => Promise.reject(new Error("ECONNREFUSED")))).alasan).toBe("gateway_tidak_terjangkau");
    expect(await kirim(() => new Response("<html>", { status: 502 }))).toEqual({ jenis: "COBA_LAGI", alasan: "gateway_tidak_terjangkau" });
    expect((await kirim(() => Response.json({ ok: true }))).alasan).toBe("respons_tidak_dikenal");
  });
});
