import { describe, expect, it, vi } from "bun:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  usePathname: () => "/sistem/pengguna",
}));

vi.mock("@/app/(dashboard)/(kepegawaian)/pegawai/[id]/account-actions", () => ({
  createPegawaiAccountAction: vi.fn(),
  updatePegawaiAccountRolesAction: vi.fn(),
  resetPegawaiAccountPasswordAction: vi.fn(),
  togglePegawaiAccountStatusAction: vi.fn(),
}));

import { UserManagement } from "../src/app/(dashboard)/sistem/pengguna/user-management";
import { ApiClientManager } from "../src/app/(dashboard)/sistem/api-client/api-client-manager";
import { CreateAccountSheet } from "../src/app/(dashboard)/(kepegawaian)/pegawai/[id]/create-account-sheet";
import { PegawaiDetailActions } from "../src/app/(dashboard)/(kepegawaian)/pegawai/pegawai-detail-actions";
import {
  KebutuhanFormSheetButton,
  PenugasanFormSheetButton,
} from "../src/app/(dashboard)/perencanaan/formasi/[id]/formasi-sheets";
import { mapApiToFormValues } from "../src/app/(dashboard)/(kepegawaian)/pegawai/pegawai-form-shared";

describe("Komponen UI §5.3 — render SSR & filter toolbar", () => {
  it("UserManagement merender toolbar cari/filter, badge filter aktif, dan tabel pengguna", () => {
    const roleOptions = [
      { value: "SUPER_ADMIN", label: "Superadmin" },
      { value: "ADMIN", label: "Admin" },
    ];
    const html = renderToStaticMarkup(
      createElement(UserManagement, {
        roleOptions,
        initialFilter: { q: "sari", role: "ADMIN", status: "aktif" },
        users: [
          {
            id: "u-1",
            name: "Sari Dewi",
            email: "sari@bps.go.id",
            isActive: true,
            roles: ["ADMIN"],
            pegawaiId: "pg-1",
          },
          {
            id: "u-2",
            name: "Sistem Tanpa Pegawai",
            email: "sys@bps.go.id",
            isActive: false,
            roles: [],
            pegawaiId: null,
          },
        ],
      }),
    );
    expect(html).toContain("2 pengguna · 1 aktif");
    expect(html).toContain("Peran: Admin");
    expect(html).toContain("Status: Aktif");
    expect(html).toContain("Sari Dewi");
    expect(html).toContain("Tanpa data pegawai");

    const kosong = renderToStaticMarkup(
      createElement(UserManagement, {
        roleOptions,
        initialFilter: { q: "nihil", role: "", status: "" },
        users: [],
      }),
    );
    expect(kosong).toContain("Tidak ada pengguna yang cocok.");
  });

  it("ApiClientManager merender toolbar cari/filter, status aktif & dicabut, serta empty state", () => {
    const html = renderToStaticMarkup(
      createElement(ApiClientManager, {
        scopeOptions: ["pegawai:read"],
        initialFilter: { q: "suaraku", status: "aktif" },
        clients: [
          {
            id: "cl-1",
            name: "Suaraku",
            description: "Aplikasi aduan",
            keyPrefix: "mnr_live",
            scopes: ["pegawai:read"],
            isActive: true,
            expiresAt: null,
            revokedAt: null,
            createdById: null,
            lastUsedAt: "2026-03-01T00:00:00.000Z",
            createdAt: "2026-01-01T00:00:00.000Z",
            updatedAt: "2026-01-01T00:00:00.000Z",
          },
          {
            id: "cl-2",
            name: "Lama",
            description: null,
            keyPrefix: "mnr_old",
            scopes: ["pegawai:read"],
            isActive: false,
            expiresAt: null,
            revokedAt: "2026-02-01T00:00:00.000Z",
            createdById: null,
            lastUsedAt: null,
            createdAt: "2026-01-01T00:00:00.000Z",
            updatedAt: "2026-02-01T00:00:00.000Z",
          },
        ],
      }),
    );
    expect(html).toContain("2 client · 1 aktif");
    expect(html).toContain("Status: Aktif");
    expect(html).toContain("Suaraku");
    expect(html).toContain("Dicabut");

    const kosong = renderToStaticMarkup(
      createElement(ApiClientManager, {
        scopeOptions: ["pegawai:read"],
        initialFilter: { q: "tidakada", status: "" },
        clients: [],
      }),
    );
    expect(kosong).toContain("Tidak ada API client yang cocok");
  });

  it("CreateAccountSheet & PegawaiDetailActions merender tombol pemicu FormSheet", () => {
    const akunHtml = renderToStaticMarkup(
      createElement(CreateAccountSheet, {
        pegawaiId: "pg-1",
        defaultName: "Sari Dewi",
        defaultEmail: "sari@bps.go.id",
        roleOptions: [{ value: "PEGAWAI", label: "Pegawai" }],
      }),
    );
    expect(akunHtml).toContain("Pegawai ini belum memiliki akun login.");
    expect(akunHtml).toContain("Buat Akun");

    const editHtml = renderToStaticMarkup(
      createElement(PegawaiDetailActions, {
        pegawaiId: "pg-1",
        namaLengkap: "Sari Dewi",
        initialValues: mapApiToFormValues({}),
        options: { unitKerja: [], jenjang: [], golongan: [], atasan: [] },
      }),
    );
    expect(editHtml).toContain(">Edit<");
  });

  it("KebutuhanFormSheetButton & PenugasanFormSheetButton merender pemicu Set Kebutuhan, Ubah, dan Tambah Penugasan", () => {
    const setHtml = renderToStaticMarkup(
      createElement(KebutuhanFormSheetButton, {
        formasiId: "f-1",
        jabatanNama: "Statistisi Muda",
        jenjangOptions: [{ id: "jj-1", nama: "Muda" }],
        defaults: { tahun: 2026, kebutuhan: 3, detail: [] },
      }),
    );
    expect(setHtml).toContain("Set Kebutuhan");

    const ubahHtml = renderToStaticMarkup(
      createElement(KebutuhanFormSheetButton, {
        formasiId: "f-1",
        jabatanNama: "Statistisi Muda",
        jenjangOptions: [{ id: "jj-1", nama: "Muda" }],
        defaults: { tahun: 2026, kebutuhan: 3, detail: [] },
        label: "Ubah",
        triggerVariant: "ghost",
        showIcon: false,
      }),
    );
    expect(ubahHtml).toContain(">Ubah<");

    const penugasanHtml = renderToStaticMarkup(
      createElement(PenugasanFormSheetButton, {
        formasiId: "f-1",
        jabatanNama: "Statistisi Muda",
        pegawaiOptions: [{ id: "pg-1", nama: "Sari", nip: "1990" }],
      }),
    );
    expect(penugasanHtml).toContain("Tambah Penugasan");
  });
});
