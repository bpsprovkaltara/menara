/**
 * Halaman sistem dan dashboard (Server Component): /sistem/audit,
 * /sistem/pengguna, /sistem/kesehatan, /sistem/api-client, /dashboard.
 * Guard SUPER_ADMIN-only, scope KEPALA di dashboard, serialisasi tanggal,
 * dan error domain. Resolver + auth di-mock; render lewat SSR statis.
 */

import { createElement, type ReactNode } from "react";
import { beforeEach, describe, expect, it, setSystemTime, vi } from "bun:test";
import { hoisted } from "./helpers/bun-compat";
import { renderPage, searchParamsOf } from "./helpers/render-page";

const mocks = hoisted(() => ({
  requirePageSession: vi.fn(),
  requirePageRole: vi.fn(),
  scopeUntukSession: vi.fn(),
  logAudit: vi.fn(),
  listPengguna: vi.fn(),
  listApiClients: vi.fn(),
  statsSdm: vi.fn(),
  agenda: vi.fn(),
  aktivitas: vi.fn(),
  rekapSelisih: vi.fn(),
  notifLayanan: vi.fn(),
  redirect: vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }),
}));

vi.mock("@/shared/lib/authz", () => ({
  requirePageSession: mocks.requirePageSession,
  requirePageRole: mocks.requirePageRole,
  scopeUntukSession: mocks.scopeUntukSession,
}));
vi.mock("next/navigation", () => ({ redirect: mocks.redirect }));
vi.mock("@/application/composition/sistem", () => ({
  resolveGetLogAuditPageUseCase: () => ({ execute: mocks.logAudit }),
  resolveListPenggunaUseCase: () => ({ execute: mocks.listPengguna }),
}));
vi.mock("@/application/composition/api-client", () => ({
  resolveListApiClientsUseCase: () => ({ execute: mocks.listApiClients }),
}));
vi.mock("@/application/composition/dashboard", () => ({
  resolveRingkasanStatistikSDMUseCase: () => ({ execute: mocks.statsSdm }),
  resolveAgendaKepegawaianUseCase: () => ({ execute: mocks.agenda }),
  resolveAktivitasTerakhirUseCase: () => ({ execute: mocks.aktivitas }),
}));
vi.mock("@/application/composition/abk", () => ({
  resolveRekapSelisihUseCase: () => ({ execute: mocks.rekapSelisih }),
}));
vi.mock("@/application/composition/layanan", () => ({
  resolveRingkasanPemberitahuanLayananUseCase: () => ({ execute: mocks.notifLayanan }),
}));
// Komponen klien: stub string; props inti diserialisasi untuk assertion kabel.
vi.mock("../src/app/(dashboard)/sistem/pengguna/user-management", () => ({
  UserManagement: ({
    users,
    roleOptions,
  }: {
    users: Array<{ name: string; email: string }>;
    roleOptions: Array<{ label: string }>;
  }) =>
    `[user-mgmt:${users.map((u) => `${u.name}(${u.email})`).join(",")}|${roleOptions.map((r) => r.label).join(",")}]`,
}));
// Filter bar klien memakai router/searchParams; stub memuat summary dan opsi.
vi.mock("../src/app/(dashboard)/sistem/audit/audit-filter-bar", () => ({
  AuditFilterBar: ({ summary, entitasOptions }: { summary: string; entitasOptions: unknown[] }) =>
    `[audit-filter:${summary}|${entitasOptions.length}]`,
}));
vi.mock("../src/app/(dashboard)/sistem/api-client/api-client-manager", () => ({
  ApiClientManager: ({
    clients,
    scopeOptions,
  }: {
    clients: Array<{ id: string; createdAt: string }>;
    scopeOptions: string[];
  }) =>
    `[api-clients:${clients.map((c) => `${c.id}@${c.createdAt}`).join(",")}|${scopeOptions.join(",")}]`,
}));
vi.mock("../src/app/(dashboard)/dashboard/dashboard-client", () => ({
  DashboardClient: (p: {
    sapaan: string;
    namaUser: string;
    cakupan: { nama: string };
    tahunAbk: number | null;
    kebutuhan: Array<{ satkerId: string; provinsi: boolean }>;
    hrefKebutuhan: string;
    tindakan: ReactNode;
  }) =>
    createElement(
      "div",
      null,
      `[dash:${p.sapaan}|${p.namaUser}|${p.cakupan.nama}|tahun=${String(p.tahunAbk)}|kebutuhan=${p.kebutuhan.map((k) => `${k.satkerId}:${k.provinsi}`).join(",")}|${p.hrefKebutuhan}]`,
      p.tindakan,
    ),
}));

import LogAuditPage from "../src/app/(dashboard)/sistem/audit/page";
import KelolaPenggunaPage from "../src/app/(dashboard)/sistem/pengguna/page";
import KesehatanSistemPage from "../src/app/(dashboard)/sistem/kesehatan/page";
import ApiClientPage from "../src/app/(dashboard)/sistem/api-client/page";
import DashboardPage from "../src/app/(dashboard)/dashboard/page";

const okv = <T>(value: T) => ({ ok: true as const, value });
const sesiAdmin = () => ({ user: { id: "u-1", role: "SUPER_ADMIN" } });

const satkerAgregat = (total: number) => ({
  total,
  perJenisKelamin: [{ kode: "LK", jumlah: total }],
  golonganDetail: [],
  perUsiaGender: [],
  perJenisJabatan: [],
  perStatusKepegawaian: [],
  rumpunJenjang: [],
});

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requirePageRole.mockResolvedValue(sesiAdmin());
  mocks.logAudit.mockResolvedValue(
    okv({ rows: [], total: 0, actorNames: new Map() }),
  );
  mocks.listPengguna.mockResolvedValue(okv([]));
  mocks.listApiClients.mockResolvedValue(okv([]));
  mocks.requirePageSession.mockResolvedValue({ user: { id: "u-1", name: "Fachri", role: "ADMIN" } });
  mocks.scopeUntukSession.mockResolvedValue(null);
  mocks.statsSdm.mockResolvedValue(
    okv({
      satkerList: [{ id: "s-1", name: "BPS Provinsi Kalimantan Utara", kodeBps: "6500", jenisSatker: "PROVINSI" }],
      totalAgregat: satkerAgregat(10),
      perSatker: { "s-1": satkerAgregat(10) },
    }),
  );
  mocks.agenda.mockResolvedValue(
    okv({
      kenaikanPangkat: { count: 2 },
      pensiun: {
        count: 1,
        daftar: [
          { nama: "Budi Santoso", satker: "BPS Kabupaten Malinau", tanggal: new Date(Date.now() + 40 * 86_400_000) },
        ],
      },
      periodeKp: [],
      usulanMenunggu: 3,
    }),
  );
  mocks.notifLayanan.mockResolvedValue(
    okv({ items: [{ key: "layanan-antrean", label: "", count: 5, href: "/layanan/antrean" }], total: 5 }),
  );
  mocks.aktivitas.mockResolvedValue(
    okv([
      { aksi: "Ditambahkan", entitas: "AK Bulanan", nama: "Sari Dewi", waktu: new Date("2026-11-10T02:00:00Z") },
    ]),
  );
  mocks.rekapSelisih.mockResolvedValue(
    okv({
      baris: [
        {
          satkerId: "s-1",
          satkerNama: "BPS Provinsi Kalimantan Utara",
          satkerKode: "6500",
          tahun: 2026,
          kebutuhan: 10,
          existingAktual: 8,
          selisihAktual: 2,
          selisih: 2,
          jumlahJabatan: 4,
          pegawaiAktif: 8,
          pegawaiTersedia: 8,
          terpetakanFormasi: 6,
          belumTerpetakan: 2,
          konflik: 0,
          tugasBelajar: 0,
          statusTidakLengkap: 0,
          selisihRiil: 2,
        },
      ],
      tren: [],
      tahunTersedia: [2026],
      tahunDipilih: 2026,
      tanggalAcuan: "2026-06-30",
      total: {
        kebutuhan: 10,
        existingAktual: 8,
        selisihAktual: 2,
        selisih: 2,
        pegawaiAktif: 8,
        pegawaiTersedia: 8,
        terpetakanFormasi: 6,
        belumTerpetakan: 2,
        konflik: 0,
        tugasBelajar: 0,
        statusTidakLengkap: 0,
        selisihRiil: 2,
        kekuranganBruto: 2,
        kelebihanBruto: 0,
      },
    }),
  );
});

describe("LogAuditPage (/sistem/audit)", () => {
  it("guard hanya SUPER_ADMIN (tanpa ADMIN/KEPALA/PEGAWAI)", async () => {
    await renderPage(LogAuditPage, { searchParams: searchParamsOf() });
    expect(mocks.requirePageRole.mock.calls[0][0]).toEqual(["SUPER_ADMIN"]);
  });

  it("filter entity/action dari query diteruskan; nilai array dibuang; page minimal 1", async () => {
    await renderPage(LogAuditPage, {
      searchParams: searchParamsOf({ entity: "tiket", action: "CREATE", page: "2" }),
    });
    expect(mocks.logAudit).toHaveBeenCalledWith({
      entity: "tiket",
      action: "CREATE",
      page: 2,
      pageSize: 30,
    });

    await renderPage(LogAuditPage, {
      searchParams: searchParamsOf({ entity: ["tiket"], action: ["CREATE"], page: "-1" }),
    });
    expect(mocks.logAudit.mock.calls[1][0]).toEqual({ page: 1, pageSize: 30 });
  });

  it("kosong → pesan; baris: label entitas/aksi dikenal, entitas/aksi tak dikenal apa adanya, aktor Sistem/nama/tak dikenal, catatan kosong", async () => {
    expect(await renderPage(LogAuditPage, { searchParams: searchParamsOf() })).toContain(
      "Belum ada catatan audit.",
    );

    const baris = (over: Record<string, unknown> = {}) => ({
      id: "log-1",
      entity: "tiket",
      action: "CREATE",
      actorId: "u-2",
      catatan: "Catatan audit",
      occurredAt: new Date("2026-11-10T04:00:00Z"),
      ...over,
    });
    mocks.logAudit.mockResolvedValue(
      okv({
        rows: [
          baris(),
          baris({ id: "log-2", entity: "entitas_baru", action: "EXPORT", actorId: null, catatan: null }),
          baris({ id: "log-3", actorId: "u-tak-ada" }),
        ],
        total: 3,
        actorNames: new Map([
          ["u-2", "Admin Kedua"],
        ]),
      }),
    );
    const html = await renderPage(LogAuditPage, { searchParams: searchParamsOf() });
    expect(html).toContain("Tiket Layanan");
    expect(html).toContain("Tambah");
    expect(html).toContain("entitas_baru");
    expect(html).toContain("EXPORT");
    expect(html).toContain("Admin Kedua");
    expect(html).toContain("Sistem"); // actorId null
    expect((html.match(/—/g) ?? []).length).toBeGreaterThanOrEqual(2); // aktor tak dikenal + catatan null
  });

  it("pagination halaman 2", async () => {
    mocks.logAudit.mockResolvedValue(okv({ rows: [], total: 45, actorNames: new Map() }));
    const html = await renderPage(LogAuditPage, { searchParams: searchParamsOf() });
    expect(html).toContain("/sistem/audit?page=2");
    expect(html).toContain("[audit-filter:45 catatan|9]");
  });

  it("pagination mempertahankan filter entity/action", async () => {
    mocks.logAudit.mockResolvedValue(okv({ rows: [], total: 45, actorNames: new Map() }));
    const html = await renderPage(LogAuditPage, {
      searchParams: searchParamsOf({ entity: "tiket", action: "CREATE" }),
    });
    expect(html).toContain("/sistem/audit?entity=tiket&amp;action=CREATE&amp;page=2");
  });

  it("error domain dari use case tidak ditelan", async () => {
    mocks.logAudit.mockResolvedValue({ ok: false, error: new Error("gagal baca audit") });
    await expect(renderPage(LogAuditPage, { searchParams: searchParamsOf() })).rejects.toThrow(
      "gagal baca audit",
    );
  });
});

describe("KelolaPenggunaPage (/sistem/pengguna)", () => {
  it("guard hanya SUPER_ADMIN; daftar pengguna diteruskan ke manajemen beserta opsi peran", async () => {
    mocks.listPengguna.mockResolvedValue(
      okv([
        {
          id: "u-2",
          name: "Admin Kedua",
          email: "admin kedua@bps.go.id",
          isActive: true,
          roles: ["ADMIN"],
          pegawaiId: null,
        },
      ]),
    );
    const html = await renderPage(KelolaPenggunaPage);
    expect(mocks.requirePageRole.mock.calls[0][0]).toEqual(["SUPER_ADMIN"]);
    expect(html).toContain("[user-mgmt:Admin Kedua(admin kedua@bps.go.id)|Superadmin,Admin,Kepala,Pegawai]");
    expect(html).toContain("Kelola Pengguna");
  });

  it("searchParams q/role/status diteruskan ke use case; nilai tidak valid diabaikan", async () => {
    mocks.listPengguna.mockResolvedValue(okv([]));
    await renderPage(KelolaPenggunaPage, {
      searchParams: searchParamsOf({ q: "  sari ", role: "ADMIN", status: "nonaktif" }),
    });
    expect(mocks.listPengguna).toHaveBeenLastCalledWith({
      q: "sari",
      role: "ADMIN",
      isActive: false,
    });

    await renderPage(KelolaPenggunaPage, {
      searchParams: searchParamsOf({ role: "BOGUS", status: "aneh" }),
    });
    expect(mocks.listPengguna).toHaveBeenLastCalledWith(undefined);
  });

  it("error domain dari use case tidak ditelan", async () => {
    mocks.listPengguna.mockResolvedValue({ ok: false, error: new Error("gagal baca user") });
    await expect(renderPage(KelolaPenggunaPage)).rejects.toThrow("gagal baca user");
  });
});

describe("KesehatanSistemPage (/sistem/kesehatan)", () => {
  it("guard hanya SUPER_ADMIN", async () => {
    await renderPage(KesehatanSistemPage);
    expect(mocks.requirePageRole.mock.calls[0][0]).toEqual(["SUPER_ADMIN"]);
  });

  it("mendaftar tautan pemantauan dengan href dan deskripsi", async () => {
    const html = await renderPage(KesehatanSistemPage);
    expect(html).toContain('href="/pegawai/status-data"');
    expect(html).toContain('href="/unit-kerja"');
    expect(html).toContain('href="/sistem/audit"');
    expect(html).toContain('href="/sistem/pengguna"');
    expect(html).toContain("Status Data Kepegawaian");
    expect(html).toContain("Unit Kerja &amp; Kepala");
    expect(html).toContain("Kesehatan Sistem");
  });
});

describe("ApiClientPage (/sistem/api-client)", () => {
  const klien = (over: Record<string, unknown> = {}) => ({
    id: "cl-1",
    name: "Suaraku",
    description: "Aplikasi mobile aduan",
    // Bukan bagian ApiClientJSON — dipasang untuk memastikan tidak bocor ke markup.
    keyHash: "HASH-RAHASIA-JANGAN-BOCOR",
    keyPrefix: "sk_live",
    scopes: ["pegawai:read"],
    isActive: true,
    expiresAt: null,
    revokedAt: null,
    createdById: null,
    lastUsedAt: null,
    createdAt: new Date("2026-01-02T03:04:05Z"),
    updatedAt: new Date("2026-01-02T03:04:05Z"),
    ...over,
  });

  it("guard hanya SUPER_ADMIN; tanggal diserialisasi ke ISO untuk komponen klien", async () => {
    mocks.listApiClients.mockResolvedValue(
      okv([
        klien(),
        klien({
          id: "cl-2",
          expiresAt: new Date("2027-01-01T00:00:00Z"),
          revokedAt: new Date("2026-06-01T00:00:00Z"),
          lastUsedAt: new Date("2026-11-01T00:00:00Z"),
        }),
      ]),
    );
    const html = await renderPage(ApiClientPage);
    expect(mocks.requirePageRole.mock.calls[0][0]).toEqual(["SUPER_ADMIN"]);
    expect(html).toContain("[api-clients:cl-1@2026-01-02T03:04:05.000Z,cl-2@2026-01-02T03:04:05.000Z|pegawai:read]");
  });

  it("hash key tidak pernah muncul di markup", async () => {
    mocks.listApiClients.mockResolvedValue(okv([klien()]));
    const html = await renderPage(ApiClientPage);
    expect(html).not.toContain("HASH-RAHASIA-JANGAN-BOCOR");
    expect(html).not.toContain("keyHash");
  });

  it("searchParams q/status diteruskan ke use case; nilai tidak valid diabaikan", async () => {
    mocks.listApiClients.mockResolvedValue(okv([]));
    await renderPage(ApiClientPage, {
      searchParams: searchParamsOf({ q: "  suaraku ", status: "dicabut" }),
    });
    expect(mocks.listApiClients).toHaveBeenLastCalledWith({
      q: "suaraku",
      status: "DICABUT",
    });

    await renderPage(ApiClientPage, {
      searchParams: searchParamsOf({ status: "bogus" }),
    });
    expect(mocks.listApiClients).toHaveBeenLastCalledWith(undefined);
  });

  it("error domain dari use case tidak ditelan", async () => {
    mocks.listApiClients.mockResolvedValue({ ok: false, error: new Error("gagal baca klien") });
    await expect(renderPage(ApiClientPage)).rejects.toThrow("gagal baca klien");
  });
});

describe("DashboardPage (/dashboard)", () => {
  it("sesi tidak valid / ditolak guard → redirect /login sebelum use case jalan", async () => {
    mocks.requirePageSession.mockRejectedValue(new Error("NEXT_REDIRECT:/login"));
    await expect(renderPage(DashboardPage)).rejects.toThrow("NEXT_REDIRECT:/login");
    expect(mocks.statsSdm).not.toHaveBeenCalled();
  });

  it("PEGAWAI → redirect /saya", async () => {
    mocks.requirePageSession.mockResolvedValue({ user: { id: "u-1", name: "Pegawai", role: "PEGAWAI" } });
    await expect(renderPage(DashboardPage)).rejects.toThrow("NEXT_REDIRECT:/saya");
    expect(mocks.statsSdm).not.toHaveBeenCalled();
  });

  it("non-KEPALA: scope null → tanpa batas, lini masa aktivitas tampil", async () => {
    const html = await renderPage(DashboardPage);
    expect(mocks.scopeUntukSession).toHaveBeenCalledTimes(1);
    expect(mocks.statsSdm).toHaveBeenCalledWith({ unitKerjaIds: undefined });
    expect(mocks.agenda).toHaveBeenCalledWith({ unitKerjaIds: undefined });
    expect(mocks.aktivitas).toHaveBeenCalledTimes(1);
    expect(mocks.rekapSelisih).toHaveBeenCalledWith({ satkerIds: undefined });
    expect(mocks.notifLayanan).toHaveBeenCalledWith({ userId: "u-1" });
    expect(html).toContain("|Seluruh Kalimantan Utara|");
    expect(html).toContain("AK Bulanan Sari Dewi ditambahkan");
    expect(html).toContain("Budi Santoso, Malinau");
    for (const href of ["/kenaikan-pangkat/usulan", "/kenaikan-pangkat", "/layanan/antrean"]) {
      expect(html).toContain(`href="${href}"`);
    }
  });

  it("KEPALA: scope subtree diteruskan ke semua use case, aktivitas tidak diambil", async () => {
    mocks.requirePageSession.mockResolvedValue({ user: { id: "u-1", name: "Kepala", role: "KEPALA" } });
    mocks.scopeUntukSession.mockResolvedValue(["s-1", "s-2"]);
    const html = await renderPage(DashboardPage);
    expect(mocks.statsSdm).toHaveBeenCalledWith({ unitKerjaIds: ["s-1", "s-2"] });
    expect(mocks.agenda).toHaveBeenCalledWith({ unitKerjaIds: ["s-1", "s-2"] });
    expect(mocks.rekapSelisih).toHaveBeenCalledWith({ satkerIds: ["s-1", "s-2"] });
    expect(mocks.aktivitas).not.toHaveBeenCalled();
    expect(html).not.toContain("Aktivitas terakhir");
    // Tautan KEPALA tidak boleh mengarah ke halaman khusus ADMIN.
    expect(html).toContain("|Semua unit Anda|");
    expect(html).toContain("|/kepala/abk]");
    expect(html).toContain('href="/kepala/persetujuan"');
    expect(html).toContain('href="/kepala/pegawai"');
    expect(html).not.toContain('href="/kenaikan-pangkat');
  });

  it("KEPALA scope kosong [] tetap diteruskan sebagai filter kosong (bukan tanpa batas)", async () => {
    mocks.requirePageSession.mockResolvedValue({ user: { id: "u-1", name: "Kepala", role: "KEPALA" } });
    mocks.scopeUntukSession.mockResolvedValue([]);
    await renderPage(DashboardPage);
    expect(mocks.statsSdm).toHaveBeenCalledWith({ unitKerjaIds: [] });
    expect(mocks.rekapSelisih).toHaveBeenCalledWith({ satkerIds: [] });
  });

  it("rekap ABK dipetakan ke kebutuhan per satker, tingkat, dan tahun; nama pengguna dipakai", async () => {
    const html = await renderPage(DashboardPage);
    expect(html).toContain("|tahun=2026|kebutuhan=s-1:true|/perencanaan]");
    expect(html).toContain("|Fachri|");
  });

  it("nama pengguna kosong → 'Pengguna'", async () => {
    mocks.requirePageSession.mockResolvedValue({ user: { id: "u-1", name: null, role: "ADMIN" } });
    const html = await renderPage(DashboardPage);
    expect(html).toContain("|Pengguna|");
  });

  it("sapaan mengikuti jam WITA: pagi, siang, sore, malam", async () => {
    const jam = (h: number) => {
      const d = new Date();
      d.setUTCHours(h - 8, 0, 0, 0);
      return d;
    };
    const kasus = [
      [8, "Selamat pagi"],
      [13, "Selamat siang"],
      [17, "Selamat sore"],
      [21, "Selamat malam"],
    ] as const;
    for (const [h, sapaan] of kasus) {
      setSystemTime(jam(h));
      try {
        const html = await renderPage(DashboardPage);
        expect(html).toContain(`[dash:${sapaan}|`);
      } finally {
        setSystemTime();
      }
    }
  });

  it("error domain dari use case tidak ditelan", async () => {
    mocks.statsSdm.mockResolvedValue({ ok: false, error: new Error("gagal statistik") });
    await expect(renderPage(DashboardPage)).rejects.toThrow("gagal statistik");
  });
});
