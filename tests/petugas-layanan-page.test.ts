/** Halaman admin petugas layanan dan komponen klien (render awal) serta panel jabatan Kabag Umum. */
import { beforeEach, describe, expect, it, vi } from "bun:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { hoisted } from "./helpers/bun-compat";
import { renderPage } from "./helpers/render-page";

const mocks = hoisted(() => ({ requirePageRole: vi.fn(), daftar: vi.fn(), opsi: vi.fn() }));

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: () => {} }) }));
vi.mock("@/shared/lib/authz", () => ({ requirePageRole: mocks.requirePageRole }));
vi.mock("@/application/composition/petugas-layanan", () => ({
  resolveDaftarPetugasLayananUseCase: () => ({ execute: mocks.daftar }),
  resolveOpsiPetugasLayananUseCase: () => ({ execute: mocks.opsi }),
}));

import PetugasLayananPage from "../src/app/(dashboard)/layanan/petugas/page";
import Galat from "../src/app/(dashboard)/layanan/petugas/error";
import { AkhiriPetugasButton } from "../src/app/(dashboard)/layanan/petugas/akhiri-petugas-button";
import { JabatanKabagUmumPanel } from "../src/app/(dashboard)/(kepegawaian)/unit-kerja/[id]/jabatan-kabag-umum-panel";

const baris = (o: Record<string, unknown>) => ({
  id: "p1", satkerId: "s1", pegawaiNama: "Budi Petugas", tanggalMulai: new Date("2026-01-01T00:00:00Z"),
  tanggalSelesai: null, ditetapkanOlehNama: "Admin Satu", ditetapkanPada: new Date("2026-01-01T02:00:00Z"), ...o,
});

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requirePageRole.mockResolvedValue({ user: { id: "u", role: "ADMIN" } });
  mocks.opsi.mockResolvedValue({
    ok: true,
    value: { satker: [{ id: "s1", nama: "BPS Provinsi" }, { id: "s2", nama: "BPS Kota" }], pegawai: [{ id: "g1", nama: "Budi", satkerId: "s1" }] },
  });
});

describe("/petugas-layanan", () => {
  it("menolak lewat guard peran sebelum membaca data", async () => {
    mocks.requirePageRole.mockRejectedValue(new Error("NEXT_REDIRECT"));
    await expect(renderPage(PetugasLayananPage)).rejects.toThrow("NEXT_REDIRECT");
    expect(mocks.daftar).not.toHaveBeenCalled();
  });

  it("menampilkan status berlaku/terjadwal/berakhir, tombol akhiri hanya untuk yang belum berakhir, dan empty state satker", async () => {
    mocks.daftar.mockResolvedValue({
      ok: true,
      value: [
        baris({}),
        baris({ id: "p2", pegawaiNama: "Sari Lama", tanggalSelesai: new Date("2026-01-31T00:00:00Z") }),
        baris({ id: "p3", pegawaiNama: "Joko Nanti", tanggalMulai: new Date("2999-01-01T00:00:00Z") }),
      ],
    });
    const html = await renderPage(PetugasLayananPage);
    expect(html).toContain("Berlaku");
    expect(html).toContain("Berakhir");
    expect(html).toContain("Terjadwal");
    expect(html).toContain("Akhiri penetapan Budi Petugas");
    expect(html).not.toContain("Akhiri penetapan Sari Lama");
    expect(html).toContain("Belum ada petugas");
    expect(html).toContain("Tetapkan petugas");
    // Satu tabel: nama satker hanya di baris pertama kelompoknya.
    expect(html.split("BPS Provinsi").length - 1).toBe(1);
  });
});

describe("komponen klien petugas layanan", () => {
  it("tombol akhiri dan halaman galat (tanpa pesan teknis)", () => {
    expect(renderToStaticMarkup(createElement(AkhiriPetugasButton, { id: "p1", nama: "Budi", mulai: "2026-01-01" }))).toContain("Akhiri");
    const html = renderToStaticMarkup(createElement(Galat, { error: new Error("rahasia SQL"), reset: () => {} }));
    expect(html).toContain("tidak dapat dimuat");
    expect(html).not.toContain("rahasia SQL");
  });
});

describe("JabatanKabagUmumPanel", () => {
  it("menampilkan nama jabatan atau 'Belum ditentukan'", () => {
    const props = { unitId: "u1", opsi: [{ id: "j1", nama: "Kepala Bagian Umum" }] };
    expect(renderToStaticMarkup(createElement(JabatanKabagUmumPanel, { ...props, jabatanKabagUmumId: "j1", namaJabatan: "Kepala Bagian Umum" }))).toContain("Kepala Bagian Umum");
    expect(renderToStaticMarkup(createElement(JabatanKabagUmumPanel, { ...props, jabatanKabagUmumId: null, namaJabatan: null }))).toContain("Belum ditentukan");
  });
});
