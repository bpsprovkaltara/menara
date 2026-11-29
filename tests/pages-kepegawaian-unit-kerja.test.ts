/**
 * Halaman /unit-kerja/[id]: identitas unit, komposisi pegawai, ringkasan ABK,
 * kepemimpinan (panel kepala unit), satker di bawahnya, 404. Resolver
 * composition, helper kepemimpinan (mengakses Prisma), dan panel klien
 * di-mock; render SSR statis.
 */

import { beforeEach, describe, expect, it, vi } from "bun:test";
import { hoisted } from "./helpers/bun-compat";
import { paramsOf, renderPage } from "./helpers/render-page";

const mocks = hoisted(() => ({
  requirePageRole: vi.fn(),
  notFound: vi.fn(() => {
    throw new Error("NEXT_NOT_FOUND");
  }),
  getUnit: vi.fn(),
  listUnit: vi.fn(),
  listPegawai: vi.fn(),
  listKatalog: vi.fn(),
  rekapSelisih: vi.fn(),
  ringkasKepemimpinan: vi.fn(),
  findUnitKabag: vi.fn(),
}));

vi.mock("@/shared/lib/authz", () => ({ requirePageRole: mocks.requirePageRole }));
vi.mock("next/navigation", () => ({
  notFound: mocks.notFound,
  usePathname: () => "/unit-kerja/uji",
}));
vi.mock("@/application/composition/unit-kerja", () => ({
  resolveGetUnitKerjaUseCase: () => ({ execute: mocks.getUnit }),
  resolveListUnitKerjaUseCase: () => ({ execute: mocks.listUnit }),
  resolveJabatanKabagUmumStore: () => ({ findUnitKerjaAktif: mocks.findUnitKabag }),
}));
vi.mock("@/application/composition/pegawai", () => ({
  resolveListPegawaiUseCase: () => ({ execute: mocks.listPegawai }),
}));
vi.mock("@/application/composition/jabatan", () => ({
  resolveListKatalogJabatanUseCase: () => ({ execute: mocks.listKatalog }),
}));
vi.mock("@/application/composition/abk", () => ({
  resolveRekapSelisihUseCase: () => ({ execute: mocks.rekapSelisih }),
}));
// Helper kepemimpinan melakukan query Prisma langsung (di-import dinamis) —
// di-mock agar tetap unit; kontrak keluarannya Map<unitId, KepemimpinanUnit>.
vi.mock("@/shared/lib/kepemimpinan-unit", () => ({
  ringkasKepemimpinanUnit: mocks.ringkasKepemimpinan,
}));
// Panel klien (form penetapan kepala + server action): stub string.
vi.mock("../src/app/(dashboard)/(kepegawaian)/unit-kerja/[id]/kepala-unit-panel", () => ({
  KepalaUnitPanel: ({
    unitNama,
    namaKepala,
    namaJabatanKepala,
    opsiJabatanKepala,
    calonKepala,
    alasanDrift,
  }: {
    unitNama: string;
    namaKepala: string | null;
    namaJabatanKepala: string | null;
    opsiJabatanKepala: { id: string; nama: string }[];
    calonKepala: { id: string; namaLengkap: string }[];
    alasanDrift: string[];
  }) =>
    `[panel-kepala:${unitNama}|${namaKepala}|${namaJabatanKepala ?? "-"}|${opsiJabatanKepala.length}|${calonKepala.length}|${alasanDrift.length}]`,
}));

vi.mock("../src/app/(dashboard)/(kepegawaian)/unit-kerja/[id]/jabatan-kabag-umum-panel", () => ({
  JabatanKabagUmumPanel: ({ namaJabatan, opsi }: { namaJabatan: string | null; opsi: unknown[] }) =>
    `[panel-kabag:${namaJabatan ?? "-"}|${opsi.length}]`,
}));

import UnitKerjaDetailPage from "../src/app/(dashboard)/(kepegawaian)/unit-kerja/[id]/page";

const okv = <T>(value: T) => ({ ok: true as const, value });

const unitFixture = (over: Record<string, unknown> = {}) => ({
  id: "s-1",
  code: "6500",
  name: "BPS Provinsi Kaltara",
  level: 0,
  parentId: null,
  kepalaId: "pg-kepala",
  sortOrder: 0,
  kodeBps: "6500",
  kodeOrg: "ORG-6500",
  jenisSatker: "PROVINSI",
  wilayah: "Kalimantan Utara",
  jabatanKepalaId: "jk-1",
  createdById: null,
  createdAt: new Date(2026, 0, 1),
  updatedAt: new Date(2026, 0, 1),
  deletedAt: null,
  ...over,
});

const pgAktif = (id: string, jenisJabatan: string, statusKepegawaian: string | null) => ({
  id,
  jenisJabatan,
  statusKepegawaian,
});

const rekapTotal = (over: Record<string, number> = {}) => ({
  kebutuhan: 12,
  existingAktual: 15,
  selisihAktual: -3,
  selisih: -3,
  pegawaiAktif: 15,
  pegawaiTersedia: 15,
  terpetakanFormasi: 7,
  belumTerpetakan: 5,
  konflik: 0,
  tugasBelajar: 0,
  statusTidakLengkap: 0,
  selisihRiil: -3,
  kekuranganBruto: 3,
  kelebihanBruto: 0,
  ...over,
});

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requirePageRole.mockResolvedValue({ user: { id: "u-1", role: "ADMIN" } });
  mocks.getUnit.mockResolvedValue(okv(unitFixture()));
  mocks.listPegawai.mockResolvedValue(
    okv({
      data: [
        pgAktif("pg-1", "FUNGSIONAL", "PNS"),
        pgAktif("pg-2", "FUNGSIONAL", null),
        pgAktif("pg-3", "PELAKSANA", "PNS_TB"),
      ],
      total: 3,
    }),
  );
  mocks.listUnit.mockResolvedValue(
    okv({ data: [{ id: "s-2", name: "BPS Kota Tarakan", code: "6571" }], total: 1 }),
  );
  mocks.ringkasKepemimpinan.mockResolvedValue(
    new Map([
      [
        "s-1",
        {
          namaKepala: "Kepala Satu",
          namaJabatanKepala: "Kepala BPS Provinsi",
          calonKepala: [{ id: "pg-2", namaLengkap: "Calon Kepala" }],
          alasanDrift: [],
        },
      ],
    ]),
  );
  mocks.findUnitKabag.mockResolvedValue({ id: "s-1", jenisSatker: "PROVINSI", jabatanKabagUmumId: null });
  mocks.rekapSelisih.mockResolvedValue(
    okv({ baris: [], tren: [], tahunTersedia: [2026], tahunDipilih: 2026, tanggalAcuan: "2026-01-01", total: rekapTotal() }),
  );
  mocks.listKatalog.mockResolvedValue(
    okv([
      { id: "jk-1", nama: "Kepala BPS Provinsi", aktif: true, pimpinanUnit: true },
      { id: "jk-2", nama: "Kepala BPS Kota", aktif: true, pimpinanUnit: true },
      { id: "jk-3", nama: "Kepala Nonaktif", aktif: false, pimpinanUnit: true },
      { id: "j-4", nama: "Statistisi", aktif: true, pimpinanUnit: false },
    ]),
  );
});

describe("UnitKerjaDetailPage", () => {
  const props = () => ({ params: paramsOf({ id: "s-1" }) });

  it("guard HR_READ_ROLES; query pegawai aktif, sub-unit, rekap tahun berjalan, kepemimpinan", async () => {
    await renderPage(UnitKerjaDetailPage, props());
    expect(mocks.requirePageRole).toHaveBeenCalledWith(["SUPER_ADMIN", "ADMIN"]);
    expect(mocks.getUnit).toHaveBeenCalledWith("s-1");
    expect(mocks.listPegawai).toHaveBeenCalledWith({
      unitKerjaId: "s-1",
      status: "AKTIF",
    });
    expect(mocks.listUnit).toHaveBeenCalledWith({ parentId: "s-1" });
    expect(mocks.rekapSelisih).toHaveBeenCalledWith({
      satkerId: "s-1",
      tahun: new Date().getFullYear(),
    });
    expect(mocks.ringkasKepemimpinan).toHaveBeenCalledWith([
      { id: "s-1", kepalaId: "pg-kepala", jabatanKepalaId: "jk-1" },
    ]);
  });

  it("panel jabatan Kabag Umum hanya pada satker provinsi", async () => {
    mocks.findUnitKabag.mockResolvedValue({ id: "s-1", jenisSatker: "PROVINSI", jabatanKabagUmumId: "jk-2" });
    const prov = await renderPage(UnitKerjaDetailPage, props());
    expect(prov).toContain("[panel-kabag:Kepala BPS Kota|3]");
    mocks.getUnit.mockResolvedValue(okv(unitFixture({ jenisSatker: "KABUPATEN" })));
    const kab = await renderPage(UnitKerjaDetailPage, props());
    expect(kab).not.toContain("[panel-kabag:");
    expect(mocks.findUnitKabag).toHaveBeenCalledTimes(1);
  });

  it("unit tidak ada → 404", async () => {
    mocks.getUnit.mockResolvedValue({ ok: false, error: new Error("db unit mati") });
    await expect(renderPage(UnitKerjaDetailPage, props())).rejects.toThrow("NEXT_NOT_FOUND");
    expect(mocks.notFound).toHaveBeenCalledTimes(1);
  });

  it("hero: nama, subtitle kode/org/wilayah, badge jenis satker & jumlah pegawai aktif", async () => {
    const html = await renderPage(UnitKerjaDetailPage, props());
    expect(html).toContain("BPS Provinsi Kaltara");
    expect(html).toContain("6500 · ORG-6500 · Kalimantan Utara");
    expect(html).toContain(">Provinsi<");
    expect(html).toContain("3 pegawai aktif");

    mocks.getUnit.mockResolvedValue(
      okv(unitFixture({ kodeOrg: null, wilayah: null, jenisSatker: null })),
    );
    const minim = await renderPage(UnitKerjaDetailPage, props());
    expect(minim).toContain("6500</p>");
    expect(minim).not.toContain("ORG-6500");
    expect(minim).not.toContain(">Provinsi<");
  });

  it("panel kepemimpinan: ringkasan + opsi hanya jabatan aktif pimpinanUnit", async () => {
    const html = await renderPage(UnitKerjaDetailPage, props());
    expect(html).toContain(
      "[panel-kepala:BPS Provinsi Kaltara|Kepala Satu|Kepala BPS Provinsi|2|1|0]",
    );

    mocks.ringkasKepemimpinan.mockResolvedValue(new Map());
    const tanpa = await renderPage(UnitKerjaDetailPage, props());
    expect(tanpa).toContain("Data kepemimpinan tidak dapat dimuat.");
    expect(tanpa).not.toContain("[panel-kepala:");
  });

  it("komposisi pegawai: frekuensi jenis jabatan & status (null → 'Tidak lengkap'), urut terbanyak", async () => {
    const html = await renderPage(UnitKerjaDetailPage, props());
    expect(html).toContain("Menurut jenis jabatan");
    expect(html).toContain("Menurut status kepegawaian");
    expect(html).toContain(">Fungsional<");
    expect(html).toContain(">Pelaksana<");
    expect(html).toContain("Tidak lengkap");
    expect(html).toContain(">PNS_TB<"); // enum mentah, bukan label
    expect(html.indexOf(">Fungsional<")).toBeLessThan(html.indexOf(">Pelaksana<"));
    expect(html).toContain('href="/pegawai?unitKerjaId=s-1"'); // tombol Lihat semua

    mocks.listPegawai.mockResolvedValue(okv({ data: [], total: 0 }));
    const kosong = await renderPage(UnitKerjaDetailPage, props());
    expect(kosong).toContain("Belum ada pegawai aktif yang tercatat pada unit ini.");
  });

  it("ringkasan ABK: angka kebutuhan/terpetakan/belum/selisih + nada warna selisih", async () => {
    const html = await renderPage(UnitKerjaDetailPage, props());
    expect(html).toContain(`Ringkasan ABK ${new Date().getFullYear()}`);
    expect(html).toContain(">12<");
    expect(html).toContain(">7<");
    expect(html).toContain(">5<");
    expect(html).toContain(">-3<");
    expect(html).toContain("text-destructive"); // selisih negatif → kurang
    expect(html).toContain('href="/perencanaan/peta-jabatan?satkerId=s-1"');

    mocks.rekapSelisih.mockResolvedValue(
      okv({ baris: [], tren: [], tahunTersedia: [2026], tahunDipilih: 2026, tanggalAcuan: "2026-01-01", total: rekapTotal({ selisihAktual: 4 }) }),
    );
    const lebih = await renderPage(UnitKerjaDetailPage, props());
    expect(lebih).toContain("text-warning");

    mocks.rekapSelisih.mockResolvedValue(
      okv({ baris: [], tren: [], tahunTersedia: [2026], tahunDipilih: 2026, tanggalAcuan: "2026-01-01", total: rekapTotal({ selisihAktual: 0 }) }),
    );
    const pas = await renderPage(UnitKerjaDetailPage, props());
    expect(pas).toContain("text-success");
  });

  it("rekap gagal → pesan ringkasan tidak dapat dimuat, angka tidak dirender", async () => {
    mocks.rekapSelisih.mockResolvedValue({ ok: false, error: new Error("abk mati") });
    const html = await renderPage(UnitKerjaDetailPage, props());
    expect(html).toContain("Ringkasan ABK tidak dapat dimuat saat ini.");
    expect(html).not.toContain(">12<");
  });

  it("satker di bawahnya: tabel tautan + kode; kosong → bagian disembunyikan", async () => {
    const html = await renderPage(UnitKerjaDetailPage, props());
    expect(html).toContain("Satker di Bawahnya");
    expect(html).toContain("1 satker berada di bawah unit ini.");
    expect(html).toContain('href="/unit-kerja/s-2"');
    expect(html).toContain("BPS Kota Tarakan");
    expect(html).toContain(">6571<");

    mocks.listUnit.mockResolvedValue(okv({ data: [], total: 0 }));
    const kosong = await renderPage(UnitKerjaDetailPage, props());
    expect(kosong).not.toContain("Satker di Bawahnya");
  });

  it("error domain dari query pegawai tidak ditelan", async () => {
    mocks.listPegawai.mockResolvedValue({ ok: false, error: new Error("db pegawai mati") });
    await expect(renderPage(UnitKerjaDetailPage, props())).rejects.toThrow("db pegawai mati");
  });
});
