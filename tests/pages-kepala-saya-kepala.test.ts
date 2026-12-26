/**
 * Halaman /kepala/* (kandidat, persetujuan, pegawai, abk): guard hanya KEPALA,
 * scope kosong → empty state eksplisit tanpa memanggil use case (invariant
 * keamanan), scope diteruskan, parsing query, gate siap-usul, kondisi kosong vs
 * terisi. Resolver di-mock; render SSR statis. Data pegawai sintetis.
 */

import { beforeEach, describe, expect, it, vi } from "bun:test";
import { hoisted } from "./helpers/bun-compat";
import { renderPage, searchParamsOf } from "./helpers/render-page";

const mocks = hoisted(() => ({
  requireScopedPage: vi.fn(),
  listPeriode: vi.fn(),
  ranking: vi.fn(),
  rekomendasi: vi.fn(),
  opsiSatker: vi.fn(),
  listPegawai: vi.fn(),
  listUsulan: vi.fn(),
  pegawaiIdsPak: vi.fn(),
  rekapSelisih: vi.fn(),
}));

vi.mock("@/shared/lib/authz", () => ({
  requireScopedPage: mocks.requireScopedPage,
  scopeKepalaKosong: (s: string[] | null) => s !== null && s.length === 0,
}));
vi.mock("@/application/composition/kelayakan", () => ({
  resolveListPeriodePenilaianUseCase: () => ({ execute: mocks.listPeriode }),
  resolveRankingKelayakanUseCase: () => ({ execute: mocks.ranking }),
}));
vi.mock("@/application/composition/rekomendasi", () => ({
  resolveListRekomendasiKepalaUseCase: () => ({ execute: mocks.rekomendasi }),
}));
vi.mock("@/application/composition/pegawai", () => ({
  resolveOpsiSatkerUseCase: () => ({ execute: mocks.opsiSatker }),
  resolveListPegawaiUseCase: () => ({ execute: mocks.listPegawai }),
}));
vi.mock("@/application/composition/usulan-kp", () => ({
  resolveListUsulanUseCase: () => ({ execute: mocks.listUsulan }),
}));
vi.mock("@/application/composition/penetapan-pak", () => ({
  resolveListPegawaiIdsDenganPenetapanPakUseCase: () => ({ execute: mocks.pegawaiIdsPak }),
}));
vi.mock("@/application/composition/abk", () => ({
  resolveRekapSelisihUseCase: () => ({ execute: mocks.rekapSelisih }),
}));
// Tombol aksi klien (submit API + dialog): bukan isi halaman server.
vi.mock("../src/app/(dashboard)/kepala/kandidat/rekomendasi-button", () => ({
  RekomendasiButton: ({
    pegawaiId,
    sudahDirekomendasikan,
  }: {
    pegawaiId: string;
    sudahDirekomendasikan: boolean;
  }) => `[rekom:${pegawaiId}:${sudahDirekomendasikan ? "ya" : "belum"}]`,
}));
// Filter bar klien (router/URL): stub yang tetap merender ringkasan jumlah.
vi.mock("../src/app/(dashboard)/kepala/pegawai/filter-bar", () => ({
  KepalaPegawaiFilterBar: ({ summary }: { summary?: string }) => `[ringkasan:${summary}]`,
}));
vi.mock("../src/app/(dashboard)/kepala/persetujuan/persetujuan-actions", () => ({
  SetujuiButton: ({ id }: { id: string }) => `[setujui:${id}]`,
  TolakButton: ({ id }: { id: string }) => `[tolak:${id}]`,
}));

import KandidatPage from "../src/app/(dashboard)/kepala/kandidat/page";
import PersetujuanPage from "../src/app/(dashboard)/kepala/persetujuan/page";
import KepalaPegawaiPage from "../src/app/(dashboard)/kepala/pegawai/page";
import AbkPage from "../src/app/(dashboard)/kepala/abk/page";

const okv = <T>(value: T) => ({ ok: true as const, value });
const sesiKepala = (scope: string[] | null) => ({
  session: { user: { id: "u-1", role: "KEPALA", pegawaiId: "pg-kepala" } },
  scope,
});

const barisRanking = (rank: number, pegawaiId: string, nama: string, keterangan: string | null) => ({
  rank,
  pegawaiId,
  namaLengkap: nama,
  jabatan: "Statistisi Ahli Pertama",
  keterangan,
  totalPoin: 100 - rank,
});

const usulanEnt = (over: Record<string, unknown> = {}) => {
  const data = {
    id: "us-1",
    pegawaiId: "pg-1",
    pegawaiNama: "Sari Dewi",
    pegawaiNip: "198001012005011001",
    golonganAwalKode: "III/a",
    golonganTujuanKode: "III/b",
    akSaatUsul: 12.5,
    statusAk: true,
    golonganAwalId: "gol-a",
    golonganTujuanId: "gol-b",
    statusDokumen: "LENGKAP",
    statusUjiKompetensi: "TIDAK_PERLU",
    periodeId: "pr-1",
    ...over,
  };
  return { toJSON: () => data };
};

const rekap = (over: Record<string, unknown> = {}) => ({
  baris: [
    {
      satkerId: "s-1",
      satkerNama: "BPS Kota Tarakan",
      satkerKode: "6571",
      kebutuhan: 12,
      pegawaiTersedia: 9,
      selisihRiil: 3,
    },
  ],
  tren: [],
  tahunTersedia: [2024, 2025],
  tahunDipilih: 2025,
  tanggalAcuan: "2025-12-31",
  total: {
    kebutuhan: 12,
    pegawaiTersedia: 9,
    terpetakanFormasi: 8,
    kekuranganBruto: 3,
    kelebihanBruto: 0,
  },
  ...over,
});

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requireScopedPage.mockResolvedValue(sesiKepala(["s-1"]));
  mocks.listPeriode.mockResolvedValue(okv(["2026-S1", "2025-S2"]));
  mocks.ranking.mockResolvedValue(
    okv({
      baris: [barisRanking(1, "pg-1", "Sari Dewi", null), barisRanking(2, "pg-2", "Budi Santoso", "Anak satker")],
    }),
  );
  mocks.rekomendasi.mockResolvedValue(okv([]));
  mocks.opsiSatker.mockResolvedValue(okv({ satker: [{ id: "s-1", nama: "BPS Provinsi Kaltara" }] }));
  mocks.listPegawai.mockResolvedValue(
    okv({
      data: [
        {
          id: "pg-1",
          namaLengkap: "Sari Dewi",
          nip: "198001012005011001",
          jabatan: "Statistisi Muda",
          unitKerjaId: "s-1",
          golongan: "III/a",
          status: "AKTIF",
        },
      ],
      total: 1,
    }),
  );
  mocks.listUsulan.mockResolvedValue(okv({ data: [], total: 0 }));
  mocks.pegawaiIdsPak.mockResolvedValue(okv([]));
  mocks.rekapSelisih.mockResolvedValue(okv(rekap()));
});

describe("KepalaKandidatPage", () => {
  it("guard hanya KEPALA — PEGAWAI/ADMIN tidak diizinkan", async () => {
    await renderPage(KandidatPage, { searchParams: searchParamsOf() });
    expect(mocks.requireScopedPage.mock.calls[0][0]).toEqual(["KEPALA"]);
  });

  it("scope KEPALA kosong → empty state eksplisit, use case tidak dipanggil", async () => {
    mocks.requireScopedPage.mockResolvedValue(sesiKepala([]));
    const html = await renderPage(KandidatPage, { searchParams: searchParamsOf() });
    expect(html).toContain("Belum ada data dalam lingkup Anda");
    expect(mocks.listPeriode).not.toHaveBeenCalled();
    expect(mocks.ranking).not.toHaveBeenCalled();
  });

  it("belum ada periode penilaian → empty state, ranking tidak dipanggil", async () => {
    mocks.listPeriode.mockResolvedValue(okv([]));
    const html = await renderPage(KandidatPage, { searchParams: searchParamsOf() });
    expect(html).toContain("Belum ada penilaian kelayakan");
    expect(mocks.ranking).not.toHaveBeenCalled();
  });

  it("default: modul mutasi + periode pertama; periode tak dikenal jatuh ke default", async () => {
    await renderPage(KandidatPage, { searchParams: searchParamsOf({ periode: "'; DROP TABLE" }) });
    expect(mocks.ranking).toHaveBeenCalledWith("MUTASI", "2026-S1", ["s-1"]);
    expect(mocks.rekomendasi).toHaveBeenCalledWith({
      periode: "2026-S1",
      modul: "MUTASI",
      unitKerjaIds: ["s-1"],
    });
  });

  it("periode valid + modul tugas-belajar dari query dipakai (TBIB)", async () => {
    const html = await renderPage(KandidatPage, {
      searchParams: searchParamsOf({ modul: "tugas-belajar", periode: "2025-S2" }),
    });
    expect(mocks.ranking).toHaveBeenCalledWith("TBIB", "2025-S2", ["s-1"]);
    expect(html).toContain("Peringkat Kelayakan Tugas Belajar — 2025-S2");
  });

  it("baris peringkat: nama, jabatan, keterangan (null → '-'), poin, chip modul/periode membawa query", async () => {
    const html = await renderPage(KandidatPage, { searchParams: searchParamsOf() });
    expect(html).toContain("Peringkat Kelayakan Mutasi — 2026-S1");
    expect(html).toContain("Sari Dewi");
    expect(html).toContain("Statistisi Ahli Pertama");
    expect(html).toContain(">-<");
    expect(html).toContain("Anak satker");
    expect(html).toContain("[rekom:pg-1:belum]");
    expect(html).toContain("modul=tugas-belajar&amp;periode=2026-S1");
    expect(html).toContain("modul=mutasi&amp;periode=2025-S2");
  });

  it("status BERLAKU → badge Berlaku; MENUNGGU → nama unit (id tak dikenal jatuh ke id)", async () => {
    mocks.rekomendasi.mockResolvedValue(
      okv([
        { pegawaiId: "pg-1", status: { status: "BERLAKU" }, pemberi: [{ pengusulId: "pg-lain" }] },
        {
          pegawaiId: "pg-2",
          status: {
            status: "MENUNGGU",
            menunggu: [
              { unitId: "s-1", kepalaId: "k-1" },
              { unitId: "s-99", kepalaId: "k-2" },
            ],
          },
          pemberi: [],
        },
      ]),
    );
    const html = await renderPage(KandidatPage, { searchParams: searchParamsOf() });
    expect(html).toContain("Berlaku");
    expect(html).toContain("Menunggu kepala BPS Provinsi Kaltara, s-99");
    expect(mocks.opsiSatker).toHaveBeenCalledWith(["s-1", "s-99"]);
  });

  it("status TIDAK_ADA → tanpa badge; tanpa MENUNGGU → opsi satker tidak dipanggil", async () => {
    mocks.rekomendasi.mockResolvedValue(
      okv([{ pegawaiId: "pg-1", status: { status: "TIDAK_ADA" }, pemberi: [] }]),
    );
    const html = await renderPage(KandidatPage, { searchParams: searchParamsOf() });
    expect(html).not.toContain("Berlaku");
    expect(html).not.toContain("Menunggu kepala");
    expect(mocks.opsiSatker).not.toHaveBeenCalled();
  });

  it("kepala sendiri sudah memberi rekomendasi → tombol menandai 'ya'", async () => {
    mocks.rekomendasi.mockResolvedValue(
      okv([
        {
          pegawaiId: "pg-1",
          status: { status: "MENUNGGU", menunggu: [{ unitId: "s-1", kepalaId: "k-1" }] },
          pemberi: [{ pengusulId: "pg-kepala" }, { pengusulId: "pg-lain" }],
        },
      ]),
    );
    const html = await renderPage(KandidatPage, { searchParams: searchParamsOf() });
    expect(html).toContain("[rekom:pg-1:ya]");
    expect(html).toContain("[rekom:pg-2:belum]");
  });

  it("peringkat kosong → pesan kosong periode", async () => {
    mocks.ranking.mockResolvedValue(okv({ baris: [] }));
    const html = await renderPage(KandidatPage, { searchParams: searchParamsOf() });
    expect(html).toContain("Belum ada penilaian untuk periode ini");
  });

  it("error domain dari use case tidak ditelan", async () => {
    mocks.listPeriode.mockResolvedValue({ ok: false, error: new Error("gagal baca periode") });
    await expect(renderPage(KandidatPage, { searchParams: searchParamsOf() })).rejects.toThrow(
      "gagal baca periode",
    );
  });
});

describe("KepalaPersetujuanPage", () => {
  it("guard hanya KEPALA", async () => {
    await renderPage(PersetujuanPage);
    expect(mocks.requireScopedPage.mock.calls[0][0]).toEqual(["KEPALA"]);
  });

  it("scope KEPALA kosong → empty state eksplisit, use case tidak dipanggil", async () => {
    mocks.requireScopedPage.mockResolvedValue(sesiKepala([]));
    const html = await renderPage(PersetujuanPage);
    expect(html).toContain("Belum ada data dalam lingkup Anda");
    expect(mocks.listUsulan).not.toHaveBeenCalled();
  });

  it("usulan dibatasi status SIAP_VERIFIKASI + scope KEPALA", async () => {
    await renderPage(PersetujuanPage);
    expect(mocks.listUsulan).toHaveBeenCalledWith({
      statusUsulan: "SIAP_VERIFIKASI",
      unitKerjaIds: ["s-1"],
    });
  });

  it("belum ada usulan → header 0 + pesan kosong; daftar PAK dipanggil dengan daftar kosong", async () => {
    const html = await renderPage(PersetujuanPage);
    expect(html).toContain("0 usulan kenaikan pangkat menunggu keputusan Anda");
    expect(html).toContain("Tidak ada usulan menunggu");
    expect(mocks.pegawaiIdsPak).toHaveBeenCalledWith([]);
  });

  it("semua gate lolos → 'Siap disetujui', dokumen lengkap, uji OK, AK 3 desimal, tombol keputusan", async () => {
    mocks.listUsulan.mockResolvedValue(okv({ data: [usulanEnt()], total: 1 }));
    mocks.pegawaiIdsPak.mockResolvedValue(okv(["pg-1"]));
    const html = await renderPage(PersetujuanPage);
    expect(html).toContain("1 usulan kenaikan pangkat menunggu keputusan Anda");
    expect(html).toContain("Sari Dewi");
    expect(html).toContain("198001012005011001");
    expect(html).toContain("III/a → III/b");
    expect(html).toContain("12.500");
    expect(html).toContain("Dok. Lengkap");
    expect(html).toContain("Uji Kompetensi OK");
    expect(html).toContain("Siap disetujui");
    expect(html).toContain("[setujui:us-1]");
    expect(html).toContain("[tolak:us-1]");
    expect(mocks.pegawaiIdsPak).toHaveBeenCalledWith(["pg-1"]);
  });

  it("dokumen belum lengkap & uji kompetensi perlu → badge merah + blocker dokumen", async () => {
    mocks.listUsulan.mockResolvedValue(
      okv({
        data: [usulanEnt({ statusDokumen: "BELUM_LENGKAP", statusUjiKompetensi: "PERLU" })],
        total: 1,
      }),
    );
    mocks.pegawaiIdsPak.mockResolvedValue(okv(["pg-1"]));
    const html = await renderPage(PersetujuanPage);
    expect(html).toContain("Dok. Belum Lengkap");
    expect(html).toContain("Uji Kompetensi Perlu");
    expect(html).toContain("Dokumen administrasi belum lengkap.");
    expect(html).not.toContain("Siap disetujui");
  });

  it("tanpa Penetapan PAK → blocker PAK; AK belum terpenuhi → blocker AK", async () => {
    mocks.listUsulan.mockResolvedValue(okv({ data: [usulanEnt()], total: 1 }));
    const tanpaPak = await renderPage(PersetujuanPage);
    expect(tanpaPak).toContain("Belum ada Penetapan PAK (PAK awal) untuk pegawai ini.");

    mocks.listUsulan.mockResolvedValue(okv({ data: [usulanEnt({ statusAk: false })], total: 1 }));
    mocks.pegawaiIdsPak.mockResolvedValue(okv(["pg-1"]));
    const akBelum = await renderPage(PersetujuanPage);
    expect(akBelum).toContain("Angka Kredit belum memenuhi syarat kenaikan pangkat.");
  });

  it("golongan kosong → '— → —'", async () => {
    mocks.listUsulan.mockResolvedValue(
      okv({
        data: [usulanEnt({ golonganAwalKode: null, golonganTujuanKode: null })],
        total: 1,
      }),
    );
    mocks.pegawaiIdsPak.mockResolvedValue(okv(["pg-1"]));
    const html = await renderPage(PersetujuanPage);
    expect(html).toContain("— → —");
  });

  it("error domain dari use case tidak ditelan", async () => {
    mocks.listUsulan.mockResolvedValue({ ok: false, error: new Error("gagal baca usulan") });
    await expect(renderPage(PersetujuanPage)).rejects.toThrow("gagal baca usulan");
  });
});

describe("KepalaPegawaiPage", () => {
  it("guard hanya KEPALA", async () => {
    await renderPage(KepalaPegawaiPage, { searchParams: searchParamsOf() });
    expect(mocks.requireScopedPage.mock.calls[0][0]).toEqual(["KEPALA"]);
  });

  it("scope KEPALA kosong → empty state eksplisit, use case tidak dipanggil", async () => {
    mocks.requireScopedPage.mockResolvedValue(sesiKepala([]));
    const html = await renderPage(KepalaPegawaiPage, { searchParams: searchParamsOf() });
    expect(html).toContain("Belum ada data dalam lingkup Anda");
    expect(mocks.listPegawai).not.toHaveBeenCalled();
    expect(mocks.opsiSatker).not.toHaveBeenCalled();
  });

  it("baris pegawai: nama, NIP, jabatan, nama unit dari opsi satker, golongan, label status; unit tak dikenal → '—'", async () => {
    mocks.listPegawai.mockResolvedValue(
      okv({
        data: [
          {
            id: "pg-1",
            namaLengkap: "Sari Dewi",
            nip: "198001012005011001",
            jabatan: "Statistisi Muda",
            unitKerjaId: "s-1",
            golongan: "III/a",
            status: "AKTIF",
          },
          {
            id: "pg-2",
            namaLengkap: "Budi Santoso",
            nip: "198501012010011002",
            jabatan: "Pengolah Data",
            unitKerjaId: "s-99",
            golongan: "II/c",
            status: "CUTI",
          },
        ],
        total: 2,
      }),
    );
    const html = await renderPage(KepalaPegawaiPage, { searchParams: searchParamsOf() });
    expect(html).toContain("[ringkasan:2 pegawai di unit kerja yang Anda pimpin]");
    expect(html).toContain("Sari Dewi");
    expect(html).toContain("BPS Provinsi Kaltara");
    expect(html).toContain("Aktif");
    expect(html).toContain("Cuti");
    expect(html).toContain("—");
    expect(mocks.opsiSatker).toHaveBeenCalledWith(["s-1"]);
  });

  it("hasil kosong → pesan 'Belum ada pegawai'", async () => {
    mocks.listPegawai.mockResolvedValue(okv({ data: [], total: 0 }));
    const html = await renderPage(KepalaPegawaiPage, { searchParams: searchParamsOf() });
    expect(html).toContain("Belum ada pegawai");
  });

  it("page dari query dipakai (min 1); scope diteruskan ke use case daftar", async () => {
    await renderPage(KepalaPegawaiPage, { searchParams: searchParamsOf({ page: "2" }) });
    expect(mocks.listPegawai).toHaveBeenCalledWith({ unitKerjaIds: ["s-1"], page: 2, limit: 20 });
    await renderPage(KepalaPegawaiPage, { searchParams: searchParamsOf({ page: "-3" }) });
    expect(mocks.listPegawai.mock.calls[1][0]).toMatchObject({ page: 1 });
    await renderPage(KepalaPegawaiPage, { searchParams: searchParamsOf({ page: "abc" }) });
    expect(mocks.listPegawai.mock.calls[2][0]).toMatchObject({ page: 1 });
  });

  it("query search diteruskan ke use case dan dibawa di tautan halaman; kosong/spasi diabaikan", async () => {
    mocks.listPegawai.mockResolvedValue(okv({ data: [], total: 21 }));
    const html = await renderPage(KepalaPegawaiPage, {
      searchParams: searchParamsOf({ search: " sari " }),
    });
    expect(mocks.listPegawai).toHaveBeenCalledWith({
      unitKerjaIds: ["s-1"],
      page: 1,
      limit: 20,
      search: "sari",
    });
    expect(html).toContain("/kepala/pegawai?search=sari&amp;page=2");
    await renderPage(KepalaPegawaiPage, { searchParams: searchParamsOf({ search: "  " }) });
    expect(mocks.listPegawai.mock.calls[1][0]).not.toHaveProperty("search");
  });

  it("total melebihi satu halaman → tautan halaman berikutnya", async () => {
    mocks.listPegawai.mockResolvedValue(okv({ data: [], total: 21 }));
    const html = await renderPage(KepalaPegawaiPage, { searchParams: searchParamsOf() });
    expect(html).toContain("/kepala/pegawai?page=2");
  });

  it("error domain dari use case tidak ditelan", async () => {
    mocks.listPegawai.mockResolvedValue({ ok: false, error: new Error("gagal baca pegawai") });
    await expect(
      renderPage(KepalaPegawaiPage, { searchParams: searchParamsOf() }),
    ).rejects.toThrow("gagal baca pegawai");
  });
});

describe("KepalaAbkPage", () => {
  it("guard hanya KEPALA", async () => {
    await renderPage(AbkPage, { searchParams: searchParamsOf() });
    expect(mocks.requireScopedPage.mock.calls[0][0]).toEqual(["KEPALA"]);
  });

  it("scope KEPALA kosong → empty state eksplisit, rekap tidak dipanggil", async () => {
    mocks.requireScopedPage.mockResolvedValue(sesiKepala([]));
    const html = await renderPage(AbkPage, { searchParams: searchParamsOf() });
    expect(html).toContain("Belum ada data dalam lingkup Anda");
    expect(mocks.rekapSelisih).not.toHaveBeenCalled();
  });

  it("kekurangan: ringkasan InsightBand + chip kebutuhan/tersedia/terpetakan + baris satker bersandi & selisih bertanda + chip tahun", async () => {
    const html = await renderPage(AbkPage, { searchParams: searchParamsOf() });
    expect(html).toContain("KONDISI FORMASI — TAHUN 2025");
    expect(html).toContain("Kekurangan total 3 pegawai di unit kerja Anda.");
    expect(html).toContain("Kebutuhan");
    expect(html).toContain(">12<");
    expect(html).toContain("Pegawai Tersedia");
    expect(html).toContain(">9<");
    expect(html).toContain("BPS Kota Tarakan");
    expect(html).toContain("6571");
    expect(html).toContain(">+3<");
    expect(html).toContain("per 2025-12-31");
    expect(html).toContain("/kepala/abk?tahun=2024");
    // Menu Kondisi Formasi KEPALA: daftar belum ditempatkan dicapai dari sini.
    expect(html).toContain('href="/perencanaan/antrean"');
    expect(html).toContain("Belum terpetakan");
  });

  it("kelebihan bruto → headline kelebihan", async () => {
    mocks.rekapSelisih.mockResolvedValue(
      okv(
        rekap({
          total: {
            kebutuhan: 12,
            pegawaiTersedia: 9,
            terpetakanFormasi: 8,
            kekuranganBruto: 0,
            kelebihanBruto: 2,
          },
        }),
      ),
    );
    const html = await renderPage(AbkPage, { searchParams: searchParamsOf() });
    expect(html).toContain("Kelebihan total 2 pegawai di unit kerja Anda.");
  });

  it("seimbang → headline seimbang", async () => {
    mocks.rekapSelisih.mockResolvedValue(
      okv(
        rekap({
          total: {
            kebutuhan: 12,
            pegawaiTersedia: 9,
            terpetakanFormasi: 8,
            kekuranganBruto: 0,
            kelebihanBruto: 0,
          },
        }),
      ),
    );
    const html = await renderPage(AbkPage, { searchParams: searchParamsOf() });
    expect(html).toContain("Kebutuhan dan ketersediaan pegawai seimbang.");
  });

  it("belum ada data ABK → empty state tanpa chip tahun", async () => {
    mocks.rekapSelisih.mockResolvedValue(
      okv(rekap({ baris: [], tahunTersedia: [], tahunDipilih: null })),
    );
    const html = await renderPage(AbkPage, { searchParams: searchParamsOf() });
    expect(html).toContain("Belum ada data ABK");
    expect(html).not.toContain("Tahun kebutuhan");
  });

  it("query tahun: 4 digit valid diteruskan; bukan 4 digit dibuang; array pakai elemen pertama", async () => {
    await renderPage(AbkPage, { searchParams: searchParamsOf({ tahun: "2024" }) });
    expect(mocks.rekapSelisih).toHaveBeenCalledWith({ tahun: 2024, satkerIds: ["s-1"] });
    await renderPage(AbkPage, { searchParams: searchParamsOf({ tahun: "20x5" }) });
    expect(mocks.rekapSelisih).toHaveBeenCalledWith({ tahun: undefined, satkerIds: ["s-1"] });
    await renderPage(AbkPage, { searchParams: searchParamsOf({ tahun: ["2025", "2026"] }) });
    expect(mocks.rekapSelisih).toHaveBeenCalledWith({ tahun: 2025, satkerIds: ["s-1"] });
  });

  it("satker tanpa kode BPS → kode tidak tampil", async () => {
    mocks.rekapSelisih.mockResolvedValue(
      okv(
        rekap({
          baris: [
            { satkerId: "s-1", satkerNama: "BPS Kota Tarakan", satkerKode: null, kebutuhan: 12, pegawaiTersedia: 9, selisihRiil: 3 },
          ],
        }),
      ),
    );
    const html = await renderPage(AbkPage, { searchParams: searchParamsOf() });
    expect(html).not.toContain("6571");
  });

  it("error domain dari use case tidak ditelan", async () => {
    mocks.rekapSelisih.mockResolvedValue({ ok: false, error: new Error("gagal rekap ABK") });
    await expect(renderPage(AbkPage, { searchParams: searchParamsOf() })).rejects.toThrow(
      "gagal rekap ABK",
    );
  });
});
