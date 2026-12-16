/**
 * Halaman layanan kepegawaian (Server Component): /layanan (daftar tiket
 * saya), /layanan/antrean, /layanan/[id] (detail), /layanan/baru. Guard peran,
 * gerbang kapasitas, kelompok tiket, tautan antar tiket, empty state,
 * pagination, dan error domain. Resolver di-mock; render lewat SSR statis.
 */

import { beforeEach, describe, expect, it, vi } from "bun:test";
import { createElement, Fragment, type ReactNode } from "react";
import { hoisted } from "./helpers/bun-compat";
import { paramsOf, renderPage, searchParamsOf } from "./helpers/render-page";

const mocks = hoisted(() => ({
  requirePageRole: vi.fn(),
  kapasitas: vi.fn(),
  listSaya: vi.fn(),
  listAntrean: vi.fn(),
  getTiket: vi.fn(),
  redirect: vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }),
  notFound: vi.fn(() => {
    throw new Error("NEXT_NOT_FOUND");
  }),
}));

vi.mock("@/shared/lib/authz", () => ({ requirePageRole: mocks.requirePageRole }));
vi.mock("next/navigation", () => ({ redirect: mocks.redirect, notFound: mocks.notFound }));
vi.mock("@/application/composition/layanan", () => ({
  resolveKapasitasLayananUseCase: () => ({ execute: mocks.kapasitas }),
  resolveDaftarPegawaiPenerimaUseCase: () => ({
    execute: async () => ({ ok: true, value: [] }),
  }),
  resolveListTiketSayaUseCase: () => ({ execute: mocks.listSaya }),
  resolveListAntreanTiketUseCase: () => ({ execute: mocks.listAntrean }),
  resolveGetTiketUseCase: () => ({ execute: mocks.getTiket }),
}));
// Komponen klien (form/aksi/server action): stub string agar tidak menarik
// server action; props penti diserialisasi untuk assertion kabel.
vi.mock("../src/app/(dashboard)/layanan/[id]/aksi-status", () => ({
  AksiStatus: ({ transisi }: { transisi: Array<{ ke: string }> }) =>
    `[aksi-status:${transisi.map((t) => t.ke).join(",")}]`,
}));
vi.mock("../src/app/(dashboard)/layanan/[id]/balas-form", () => ({
  BalasForm: ({ tiketId }: { tiketId: string }) => `[balas:${tiketId}]`,
}));
vi.mock("../src/app/(dashboard)/layanan/[id]/buka-permintaan", () => ({
  BukaPermintaan: ({ judulAsal }: { judulAsal: string }) => `[buka-permintaan:${judulAsal}]`,
}));
vi.mock("../src/app/(dashboard)/layanan/[id]/tandai-dibaca", () => ({
  TandaiDibaca: ({ tiketId }: { tiketId: string }) => `[tandai-dibaca:${tiketId}]`,
}));
// Kartu filter klien (butuh router): stub yang tetap merender ringkasan dan aksi halaman.
vi.mock("../src/app/(dashboard)/layanan/kelompok-filter-bar", () => ({
  KelompokTiketFilterBar: ({
    basePath,
    summary,
    actions,
  }: {
    basePath: string;
    summary?: ReactNode;
    actions?: ReactNode;
  }) => createElement(Fragment, null, `[filter:${basePath}]`, summary, actions),
}));
vi.mock("../src/presentation/components/layout/set-breadcrumb-label", () => ({
  SetBreadcrumbLabel: ({ label }: { label: string }) => `[breadcrumb:${label}]`,
}));
vi.mock("../src/app/(dashboard)/layanan/baru/buat-tiket-form", () => ({
  BuatTiketForm: () => "[buat-tiket-form]",
}));

import LayananPage from "../src/app/(dashboard)/layanan/page";
import AntreanLayananPage from "../src/app/(dashboard)/layanan/antrean/page";
import DetailTiketPage from "../src/app/(dashboard)/layanan/[id]/page";
import AjukanTiketPage from "../src/app/(dashboard)/layanan/baru/page";
import { NotFoundError } from "../src/core/errors/domain-error";

const okv = <T>(value: T) => ({ ok: true as const, value });
const sesi = () => ({ user: { id: "u-1", role: "ADMIN" } });

const kapasitasDefault = (over: Record<string, unknown> = {}) => ({
  punyaPegawai: true,
  gerbang: null,
  alasanTertutup: null,
  bolehAntrean: true,
  bolehAjukan: true,
  adminProvinsi: false,
  ...over,
});

/** DaftarTiketSaya item (lihat ITiketStore.DaftarTiketItem). */
const item = (over: Record<string, unknown> = {}) => ({
  id: "tiket-abc12345",
  laci: "PERMINTAAN",
  jenisPermintaan: "SALINAN_SK",
  judul: "Salinan SK kenaikan pangkat",
  status: "TERBUKA",
  jalur: "SATKER",
  satkerId: "s-1",
  pemilikPegawaiId: "pg-9",
  dikecualikanPegawaiIds: [],
  menungguPetugasSejak: new Date("2026-11-10T02:00:00Z"),
  createdAt: new Date("2026-11-09T02:00:00Z"),
  updatedAt: new Date("2026-11-10T04:00:00Z"),
  pemilikNama: "Rina Pegawai",
  satkerNama: "BPS Kabupaten Malinau",
  ...over,
});

/** TiketRow utuh (lihat ITiketStore.TiketRow). */
const tiket = (over: Record<string, unknown> = {}) => ({
  id: "tiket-abc12345",
  laci: "KONSULTASI",
  jenisPermintaan: null,
  kategoriPerubahanData: null,
  asalTiketId: null,
  judul: "Cara mengajukan cuti?",
  pemilikPegawaiId: "pg-1",
  satkerId: "s-1",
  jalur: "SATKER",
  dikecualikanPegawaiIds: [],
  status: "TERBUKA",
  menungguPetugasSejak: new Date("2026-11-10T02:00:00Z"),
  aktivitasPemilikTerakhir: new Date("2026-11-10T02:00:00Z"),
  aktivitasPetugasTerakhir: null,
  ditutupPada: null,
  createdAt: new Date("2026-11-09T02:00:00Z"),
  updatedAt: new Date("2026-11-10T02:00:00Z"),
  ...over,
});

/** DetailTiket (output GetTiket). */
const detail = (over: Record<string, unknown> = {}) => ({
  tiket: tiket(),
  utas: [],
  peranSaya: "PENJAWAB",
  bolehMembalas: true,
  transisi: [{ ke: "SELESAI", catatanWajib: false }],
  bolehBukaPermintaan: true,
  suratTugas: null,
  bolehUbahSuratTugas: false,
  gerbangKosong: false,
  tautan: { asal: null, turunan: [] },
  ...over,
});

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requirePageRole.mockResolvedValue(sesi());
  mocks.kapasitas.mockResolvedValue(okv(kapasitasDefault()));
  mocks.listSaya.mockResolvedValue(okv({ rows: [item()], total: 1, punyaPegawai: true }));
  mocks.listAntrean.mockResolvedValue(
    okv({ rows: [{ ...item(), peranSaya: "PENJAWAB" }], total: 1 }),
  );
  mocks.getTiket.mockResolvedValue(okv(detail()));
});

describe("LayananPage (/layanan)", () => {
  it("guard dipanggil untuk semua peran (termasuk PEGAWAI) sebelum data diambil", async () => {
    await renderPage(LayananPage, { searchParams: searchParamsOf() });
    const roles = mocks.requirePageRole.mock.calls[0][0] as string[];
    expect(roles).toEqual(
      expect.arrayContaining(["SUPER_ADMIN", "ADMIN", "KEPALA", "PEGAWAI"]),
    );
  });

  it("bolehAjukan → tombol Ajukan; tidak boleh → tombol dan arahan empty state hilang", async () => {
    const html = await renderPage(LayananPage, { searchParams: searchParamsOf() });
    expect(html).toContain('href="/layanan/baru"');

    mocks.kapasitas.mockResolvedValue(okv(kapasitasDefault({ bolehAjukan: false })));
    mocks.listSaya.mockResolvedValue(okv({ rows: [], total: 0, punyaPegawai: true }));
    const tanpa = await renderPage(LayananPage, { searchParams: searchParamsOf() });
    expect(tanpa).not.toContain('href="/layanan/baru"');
    expect(tanpa).toContain("Belum ada tiket terbuka");
    expect(tanpa).not.toContain("Gunakan tombol Ajukan");
  });

  it("akun tanpa pegawai dan gerbang tertutup menampilkan peringatannya", async () => {
    mocks.kapasitas.mockResolvedValue(
      okv(kapasitasDefault({ punyaPegawai: false, alasanTertutup: "PETUGAS_KOSONG" })),
    );
    const html = await renderPage(LayananPage, { searchParams: searchParamsOf() });
    expect(html).toContain("Akun ini tidak tertaut data pegawai.");
    expect(html).toContain("belum memiliki petugas layanan yang berlaku");
    expect(html).toContain("Hubungi admin kepegawaian untuk melengkapinya.");
  });

  it("baris tiket: kode pendek, jenis, judul, status, label menunggu pemilik, waktu WITA, tautan detail", async () => {
    const html = await renderPage(LayananPage, { searchParams: searchParamsOf() });
    expect(html).toContain("#tiket-ab");
    expect(html).toContain("Permintaan · Salinan SK");
    expect(html).toContain("Salinan SK kenaikan pangkat");
    expect(html).toContain("Terbuka");
    expect(html).toContain("Menunggu petugas");
    expect(html).toContain("Nov 2026");
    expect(html).toContain("WITA");
    expect(html).toContain('href="/layanan/tiket-abc12345"');
  });

  it("kelompok=ditutup diteruskan ke use case; nilai lain jatuh ke TERBUKA", async () => {
    await renderPage(LayananPage, { searchParams: searchParamsOf({ kelompok: "ditutup" }) });
    expect(mocks.listSaya.mock.calls[0][0]).toMatchObject({ kelompok: "DITUTUP", page: 1 });
    await renderPage(LayananPage, {
      searchParams: searchParamsOf({ kelompok: "aneh", page: "-3" }),
    });
    expect(mocks.listSaya.mock.calls[1][0]).toMatchObject({ kelompok: "TERBUKA", page: 1 });
  });

  it("toolbar: h1 sr-only, ringkasan jumlah menurut kelompok, filter kelompok ke /layanan", async () => {
    const html = await renderPage(LayananPage, { searchParams: searchParamsOf() });
    expect(html).toContain('<h1 class="sr-only">Layanan Kepegawaian</h1>');
    expect(html).toContain("[filter:/layanan]1 tiket terbuka");
    const ditutup = await renderPage(LayananPage, {
      searchParams: searchParamsOf({ kelompok: "ditutup" }),
    });
    expect(ditutup).toContain("1 tiket ditutup");
  });

  it("tiket ditutup: label menunggu 'Ditutup', empty state tanpa deskripsi ajukan", async () => {
    mocks.listSaya.mockResolvedValue(
      okv({
        rows: [item({ status: "SELESAI", menungguPetugasSejak: null })],
        total: 1,
        punyaPegawai: true,
      }),
    );
    const html = await renderPage(LayananPage, { searchParams: searchParamsOf() });
    expect(html).toContain("Ditutup");
    expect(html).not.toContain("Belum ada tiket terbuka");

    mocks.listSaya.mockResolvedValue(
      okv({ rows: [], total: 0, punyaPegawai: true }),
    );
    const kosong = await renderPage(LayananPage, {
      searchParams: searchParamsOf({ kelompok: "ditutup" }),
    });
    expect(kosong).toContain("Belum ada tiket ditutup");
  });

  it("pagination halaman 2 membawa kelompok filter", async () => {
    mocks.listSaya.mockResolvedValue(
      okv({ rows: [item()], total: 45, punyaPegawai: true }),
    );
    const html = await renderPage(LayananPage, {
      searchParams: searchParamsOf({ kelompok: "ditutup", page: "2" }),
    });
    expect(html).toContain("page=2");
    expect(html).toContain("kelompok=ditutup");
    expect(mocks.listSaya.mock.calls[0][0]).toMatchObject({ page: 2 });
  });

  it("error domain dari use case tidak ditelan", async () => {
    mocks.listSaya.mockResolvedValue({ ok: false, error: new Error("gagal daftar tiket") });
    await expect(renderPage(LayananPage, { searchParams: searchParamsOf() })).rejects.toThrow(
      "gagal daftar tiket",
    );
  });
});

describe("AntreanLayananPage (/layanan/antrean)", () => {
  it("guard dipanggil untuk semua peran; kapasitas dibaca dengan userId sesi", async () => {
    await renderPage(AntreanLayananPage, { searchParams: searchParamsOf() });
    const roles = mocks.requirePageRole.mock.calls[0][0] as string[];
    expect(roles).toEqual(expect.arrayContaining(["PEGAWAI"]));
    expect(mocks.kapasitas).toHaveBeenCalledWith({ userId: "u-1" });
  });

  it("tanpa kapasitas antrean → redirect /layanan, daftar tidak diambil", async () => {
    mocks.kapasitas.mockResolvedValue(okv(kapasitasDefault({ bolehAntrean: false })));
    await expect(
      renderPage(AntreanLayananPage, { searchParams: searchParamsOf() }),
    ).rejects.toThrow("NEXT_REDIRECT:/layanan");
    expect(mocks.listAntrean).not.toHaveBeenCalled();
  });

  it("ADMIN provinsi melihat teks bantuan; selain itu tidak", async () => {
    mocks.kapasitas.mockResolvedValue(okv(kapasitasDefault({ adminProvinsi: true })));
    expect(await renderPage(AntreanLayananPage, { searchParams: searchParamsOf() })).toContain(
      "Sebagai ADMIN provinsi",
    );
    mocks.kapasitas.mockResolvedValue(okv(kapasitasDefault({ adminProvinsi: false })));
    expect(await renderPage(AntreanLayananPage, { searchParams: searchParamsOf() })).not.toContain(
      "Sebagai ADMIN provinsi",
    );
  });

  it("baris antrean: pemilik + satker ringkas, hanya baris baca-saja ditandai Membaca, menunggu sejak, tautan dari=antrean", async () => {
    mocks.listAntrean.mockResolvedValue(
      okv({
        rows: [
          { ...item(), peranSaya: "PENJAWAB" },
          {
            ...item({ id: "tiket-xyz98765", pemilikNama: "Budi Pembaca", menungguPetugasSejak: null }),
            peranSaya: "PEMBACA",
          },
        ],
        total: 2,
      }),
    );
    const html = await renderPage(AntreanLayananPage, { searchParams: searchParamsOf() });
    expect(html).toContain("Rina Pegawai");
    expect(html).toContain("Malinau"); // labelSingkatSatker
    expect(html).not.toContain("Menjawab");
    expect(html.match(/>Membaca</g)).toHaveLength(1);
    expect(html).toContain("Menunggu Anda"); // PENJAWAB, menunggu sejak terisi
    expect(html).toContain("Menunggu pemilik"); // PEMBACA, menunggu sejak null
    expect(html).not.toContain("BPS Kabupaten Malinau"); // hanya label ringkas
    expect(html).toContain('href="/layanan/tiket-abc12345?dari=antrean"');
  });

  it("kelompok ditutup/terbuka diteruskan; empty state sesuai kelompok", async () => {
    mocks.listAntrean.mockResolvedValue(okv({ rows: [], total: 0 }));
    const terbuka = await renderPage(AntreanLayananPage, { searchParams: searchParamsOf() });
    expect(terbuka).toContain("Antrean kosong");
    expect(mocks.listAntrean.mock.calls[0][0]).toMatchObject({ kelompok: "TERBUKA", page: 1 });

    const ditutup = await renderPage(AntreanLayananPage, {
      searchParams: searchParamsOf({ kelompok: "ditutup" }),
    });
    expect(ditutup).toContain("Belum ada tiket ditutup");
    expect(mocks.listAntrean.mock.calls[1][0]).toMatchObject({ kelompok: "DITUTUP" });
  });

  it("toolbar: h1 sr-only dan ringkasan antrean; filter kelompok ke /layanan/antrean", async () => {
    const html = await renderPage(AntreanLayananPage, { searchParams: searchParamsOf() });
    expect(html).toContain('<h1 class="sr-only">Antrean Layanan</h1>');
    expect(html).toContain("[filter:/layanan/antrean]1 tiket terbuka");
  });

  it("pagination membawa kelompok; page tak valid jatuh ke 1", async () => {
    mocks.listAntrean.mockResolvedValue(okv({ rows: [{ ...item(), peranSaya: "PENJAWAB" }], total: 45 }));
    const html = await renderPage(AntreanLayananPage, {
      searchParams: searchParamsOf({ kelompok: "ditutup", page: "abc" }),
    });
    expect(html).toContain("page=2");
    expect(html).toContain("kelompok=ditutup");
    expect(mocks.listAntrean.mock.calls[0][0]).toMatchObject({ page: 1 });
  });

  it("error domain dari use case tidak ditelan", async () => {
    mocks.listAntrean.mockResolvedValue({ ok: false, error: new Error("antrean meledak") });
    await expect(
      renderPage(AntreanLayananPage, { searchParams: searchParamsOf() }),
    ).rejects.toThrow("antrean meledak");
  });
});

describe("DetailTiketPage (/layanan/[id])", () => {
  const props = () => ({ params: paramsOf({ id: "tiket-abc12345" }) });

  it("guard semua peran; tiket diambil dengan userId sesi dan id dari params", async () => {
    await renderPage(DetailTiketPage, props());
    expect(mocks.requirePageRole).toHaveBeenCalledTimes(1);
    expect(mocks.getTiket).toHaveBeenCalledWith({ userId: "u-1", tiketId: "tiket-abc12345" });
  });

  it("NotFoundError → 404; error lain dilempar ulang", async () => {
    mocks.getTiket.mockResolvedValue({
      ok: false,
      error: new NotFoundError("Tiket tidak ditemukan"),
    });
    await expect(renderPage(DetailTiketPage, props())).rejects.toThrow("NEXT_NOT_FOUND");
    expect(mocks.notFound).toHaveBeenCalledTimes(1);

    mocks.getTiket.mockResolvedValue({ ok: false, error: new Error("db mati") });
    await expect(renderPage(DetailTiketPage, props())).rejects.toThrow("db mati");
    expect(mocks.notFound).toHaveBeenCalledTimes(1);
  });

  it("tiket terbuka: hero (kode + jenis + jalur satker), aksi status, buka permintaan, balas, tandai dibaca", async () => {
    const html = await renderPage(DetailTiketPage, props());
    expect(html).toContain("Cara mengajukan cuti?");
    expect(html).toContain("#tiket-ab · Konsultasi");
    expect(html).not.toContain("dikirim ke provinsi");
    expect(html).toContain("[aksi-status:SELESAI]");
    expect(html).toContain("[buka-permintaan:Cara mengajukan cuti?]");
    expect(html).toContain("[balas:tiket-abc12345]");
    expect(html).toContain("[tandai-dibaca:tiket-abc12345]");
    expect(html).toContain("[breadcrumb:Cara mengajukan cuti?]");
    // Status: "Terbuka" polos tidak dibadge; giliran penjawab yang ditonjolkan.
    expect(html).not.toContain(">Terbuka<");
    expect(html).toContain("Menunggu Anda");
    expect(html).toContain('aria-labelledby="judul-tindak-lanjut"');
  });

  it("jalur provinsi ditandai di subjudul", async () => {
    mocks.getTiket.mockResolvedValue(
      okv(detail({ tiket: tiket({ jalur: "PROVINSI" }) })),
    );
    const html = await renderPage(DetailTiketPage, props());
    expect(html).toContain("dikirim ke provinsi");
  });

  it("gerbang satker kosong + terbuka → peringatan; tiket ditutup → tanpa peringatan dan tanpa aksi", async () => {
    const kosong = await renderPage(DetailTiketPage, props());
    mocks.getTiket.mockResolvedValue(okv(detail({ gerbangKosong: true })));
    expect(await renderPage(DetailTiketPage, props())).toContain(
      "Petugas satuan kerja sedang kosong",
    );
    expect(kosong).not.toContain("Petugas satker sedang kosong");

    mocks.getTiket.mockResolvedValue(
      okv(
        detail({
          tiket: tiket({ status: "SELESAI", ditutupPada: new Date("2026-11-10T02:00:00Z") }),
          gerbangKosong: true,
          bolehMembalas: false,
          transisi: [],
          bolehBukaPermintaan: false,
        }),
      ),
    );
    const ditutup = await renderPage(DetailTiketPage, props());
    expect(ditutup).toContain("Tiket ini sudah ditutup.");
    expect(ditutup).not.toContain("Petugas satuan kerja sedang kosong");
    expect(ditutup).not.toContain("[aksi-status");
    expect(ditutup).not.toContain("[balas:");
    expect(ditutup).not.toContain("[buka-permintaan");
  });

  it("tiket terbuka tanpa transisi/izin: komponen aksi tidak dirender", async () => {
    mocks.getTiket.mockResolvedValue(
      okv(detail({ transisi: [], bolehBukaPermintaan: false, bolehMembalas: false })),
    );
    const html = await renderPage(DetailTiketPage, props());
    expect(html).not.toContain("[aksi-status");
    expect(html).not.toContain("[buka-permintaan");
    expect(html).not.toContain("[balas:");
  });

  it("utas: pesan berisi + lampiran (tautan unduh + ukuran), pesan tanpa isi, perubahan status dengan dan tanpa catatan", async () => {
    const entri = (id: string, over: Record<string, unknown> = {}) => ({
      id,
      jenis: "PESAN",
      isi: "Isi pesan",
      statusLama: null,
      statusBaru: null,
      createdAt: new Date("2026-11-10T04:00:00Z"),
      pengirim: { pegawaiId: "pg-1", nama: "Rina Pegawai" },
      lampiran: [],
      ...over,
    });
    mocks.getTiket.mockResolvedValue(
      okv(
        detail({
          utas: [
            entri("e1", {
              isi: null,
              lampiran: [{ id: "lmp-1", namaTampil: "sk-2026.pdf", mimeType: "application/pdf", ukuran: 2048 }],
            }),
            entri("e2"),
            entri("e3", {
              jenis: "PERUBAHAN_STATUS",
              isi: "Diteruskan ke provinsi",
              statusBaru: "DITERUSKAN",
            }),
            entri("e4", { jenis: "PERUBAHAN_STATUS", isi: null, statusBaru: null }),
          ],
        }),
      ),
    );
    const html = await renderPage(DetailTiketPage, props());
    expect(html).toContain("Isi pesan");
    expect(html).toContain('href="/api/v1/layanan/tiket/tiket-abc12345/lampiran/lmp-1"');
    expect(html).toContain("sk-2026.pdf");
    expect(html).toContain("2 KB");
    expect(html).toContain("menandai tiket diteruskan");
    expect(html).toContain("Diteruskan ke provinsi");
    expect(html).toContain("menandai tiket terbuka"); // statusBaru null → status tiket
    expect(html).toContain(">Pemohon<"); // pg-1 pemilik, dibaca penjawab
    expect(html).not.toContain(">Petugas<");
  });

  it("tiket tertaut: asal + turunan dengan perannya; tanpa tautan bagian tidak muncul", async () => {
    mocks.getTiket.mockResolvedValue(
      okv(
        detail({
          tautan: {
            asal: {
              id: "tiket-asal9999",
              judul: "Tiket asal",
              laci: "KONSULTASI",
              jenisPermintaan: null,
              status: "SELESAI",
              pemilikPegawaiId: "pg-1",
              jalur: "SATKER",
              dikecualikanPegawaiIds: [],
              satkerId: "s-1",
            },
            turunan: [
              {
                id: "tiket-turun001",
                judul: "Permintaan SK",
                laci: "PERMINTAAN",
                jenisPermintaan: "SALINAN_SK",
                status: "TERBUKA",
                pemilikPegawaiId: "pg-1",
                jalur: "SATKER",
                dikecualikanPegawaiIds: [],
                satkerId: "s-1",
              },
            ],
          },
        }),
      ),
    );
    const html = await renderPage(DetailTiketPage, props());
    expect(html).toContain("Tiket tertaut");
    expect(html).toContain("Konsultasi asal:");
    expect(html).toContain("Permintaan dari konsultasi ini:");
    expect(html).toContain('href="/layanan/tiket-asal9999"');
    expect(html).toContain("#tiket-as Tiket asal");

    mocks.getTiket.mockResolvedValue(okv(detail()));
    expect(await renderPage(DetailTiketPage, props())).not.toContain("Tiket tertaut");
  });
});

describe("AjukanTiketPage (/layanan/baru)", () => {
  it("guard semua peran; boleh mengajukan → form tersedia", async () => {
    const html = await renderPage(AjukanTiketPage);
    const roles = mocks.requirePageRole.mock.calls[0][0] as string[];
    expect(roles).toEqual(expect.arrayContaining(["PEGAWAI"]));
    expect(html).toContain("Ajukan Layanan");
    expect(html).toContain("[buat-tiket-form]");
  });

  it("gerbang menutup pengajuan → redirect /layanan", async () => {
    mocks.kapasitas.mockResolvedValue(okv(kapasitasDefault({ bolehAjukan: false })));
    await expect(renderPage(AjukanTiketPage)).rejects.toThrow("NEXT_REDIRECT:/layanan");
  });

  it("error domain dari kapasitas tidak ditelan", async () => {
    mocks.kapasitas.mockResolvedValue({ ok: false, error: new Error("gerbang gagal") });
    await expect(renderPage(AjukanTiketPage)).rejects.toThrow("gerbang gagal");
  });
});
