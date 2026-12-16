import type { IGerbangLayananQuery } from "@/core/repositories/IGerbangLayananQuery";
import type {
  IPembacaTiketQuery,
  PegawaiPenerima,
  PembacaTiketTermuat,
  SatkerNaskahTermuat,
} from "@/core/repositories/IPembacaTiketQuery";
import type {
  DaftarTiketItem,
  EntriRow,
  ITiketStore,
  KunciSuratTugasData,
  LampiranBaru,
  LampiranBerisi,
  SelesaikanSuratTugasData,
  TiketRow,
  TulisPadaTiketTerbuka,
  UbahSuratTugasData,
  UbahSuratTugasPetugasData,
} from "@/core/repositories/ITiketStore";
import { evaluasiKriteria } from "@/core/services/akses-tiket";
import type { SuratTugasRow, SuratTugasTermuat } from "@/core/services/surat-tugas";
import { STATUS_AKTIF } from "@/core/services/tiket-transisi";
import type { KonteksGerbang, PembacaTiket } from "@/core/services/gerbang-layanan";

export const PROV = "satker-prov";
export const KAB = "satker-kab";

export const PEMBACA_KOSONG: PembacaTiketTermuat = {
  pegawaiId: null,
  satkerId: null,
  adminProvinsi: false,
  superAdmin: false,
  kepalaSatker: false,
  kepalaBagianUmum: false,
};

export function pembaca(
  pegawaiId: string,
  satkerId: string,
  sebagian: Partial<PembacaTiketTermuat> = {},
): PembacaTiketTermuat {
  return { ...PEMBACA_KOSONG, pegawaiId, satkerId, ...sebagian };
}

/** Peta `userId` ke pembaca. userId = pegawaiId untuk kemudahan. */
export function buatFakePembacaQuery(
  peta: Record<string, PembacaTiketTermuat>,
  kandidat: PembacaTiket[] = [],
  pegawaiAktif: PegawaiPenerima[] = [],
  satker: Record<string, SatkerNaskahTermuat> = {},
): IPembacaTiketQuery & { dipanggilKandidat: string[][] } {
  const dipanggilKandidat: string[][] = [];
  return {
    dipanggilKandidat,
    async muatPembaca(userId) {
      return peta[userId] ?? PEMBACA_KOSONG;
    },
    async muatKandidatPenjawab(ids) {
      dipanggilKandidat.push([...ids]);
      return kandidat;
    },
    async muatSatkerNaskah(satkerId) {
      return satker[satkerId] ?? null;
    },
    async muatPegawaiAktif(ids) {
      return ids ? pegawaiAktif.filter((p) => ids.includes(p.pegawaiId)) : pegawaiAktif;
    },
  };
}

export function buatFakeGerbangQuery(
  peta: Record<string, KonteksGerbang | null>,
): IGerbangLayananQuery {
  return { muatKonteks: async (satkerId) => peta[satkerId] ?? null };
}

export const KONTEKS_KAB_TERBUKA: KonteksGerbang = {
  jenisSatker: "KABUPATEN",
  petugasLayanan: [{ pegawaiId: "ptg-kab", berlaku: true }],
};

export const KONTEKS_PROV_TERBUKA: KonteksGerbang = {
  jenisSatker: "PROVINSI",
  petugasLayanan: [{ pegawaiId: "ptg-prov", berlaku: true }],
};

export type TiketFake = TiketRow & { pemilikNama?: string };

export function tiketFake(sebagian: Partial<TiketRow> = {}): TiketRow {
  const pada = new Date("2026-10-01T00:00:00Z");
  return {
    id: "tiket-1",
    laci: "KONSULTASI",
    jenisPermintaan: null,
    kategoriPerubahanData: null,
    asalTiketId: null,
    judul: "Judul tiket",
    pemilikPegawaiId: "pemilik",
    satkerId: KAB,
    jalur: "SATKER",
    dikecualikanPegawaiIds: [],
    status: "TERBUKA",
    menungguPetugasSejak: pada,
    aktivitasPemilikTerakhir: pada,
    aktivitasPetugasTerakhir: null,
    ditutupPada: null,
    createdAt: pada,
    updatedAt: pada,
    ...sebagian,
  };
}

/** Sisi petugas kosong, seperti baris yang baru dibuat. */
export function dariRow(row: SuratTugasRow): SuratTugasTermuat {
  return {
    ...row,
    nomor: null,
    tanggalSurat: null,
    penandatanganPegawaiId: null,
    penandatanganSebutan: null,
    penandatanganNama: null,
    siapTtdPada: null,
  };
}

/** Store in-memory. `tulis` merekam setiap tulisan; CAS meniru PrismaTiketStore (statusLama tepat, atau STATUS_AKTIF). */
export function buatFakeTiketStore(
  awal: TiketRow[] = [],
  utas: Record<string, EntriRow[]> = {},
  hitung: { tanggapanUntukPemilik: number; menungguPenjawab: number } = {
    tanggapanUntukPemilik: 0,
    menungguPenjawab: 0,
  },
  /** Kunci `${tiketId}/${lampiranId}`. */
  lampiran: Record<string, LampiranBerisi> = {},
) {
  const tiket = new Map(awal.map((t) => [t.id, { ...t }]));
  const daftarArgs: Array<{ mode: "SAYA" | "ANTREAN"; kelompok: string; skip: number; take: number }> = [];
  const tulis: TulisPadaTiketTerbuka[] = [];
  const dibuat: Parameters<ITiketStore["buatTiket"]>[0][] = [];
  const dibaca: Array<{ tiketId: string; pegawaiId: string; pada: Date }> = [];
  const suratTugas = new Map<string, SuratTugasTermuat>();
  const diubah: UbahSuratTugasData[] = [];
  const diubahPetugas: UbahSuratTugasPetugasData[] = [];
  const dikunci: KunciSuratTugasData[] = [];
  const dibukaKunci: string[] = [];
  const diselesaikan: SelesaikanSuratTugasData[] = [];
  let urut = 0;

  const store: ITiketStore = {
    async cariTiket(id) {
      return tiket.get(id) ?? null;
    },
    async muatUtas(tiketId) {
      return utas[tiketId] ?? [];
    },
    async daftarTiket(kriteria, mode, filter) {
      daftarArgs.push({ mode, ...filter });
      const cocok = [...tiket.values()].filter((t) => {
        const { terlihat } = evaluasiKriteria(kriteria, t);
        const milik = t.pemilikPegawaiId === kriteria.pegawaiId;
        if (mode === "SAYA" ? !milik : milik || !terlihat) return false;
        return filter.kelompok === "TERBUKA"
          ? STATUS_AKTIF.includes(t.status)
          : !STATUS_AKTIF.includes(t.status);
      });
      const rows: DaftarTiketItem[] = cocok
        .slice(filter.skip, filter.skip + filter.take)
        .map((t) => ({ ...t, pemilikNama: `Nama ${t.pemilikPegawaiId}`, satkerNama: `Satker ${t.satkerId}` }));
      return { rows, total: cocok.length };
    },
    async muatTautan(tiketId) {
      const semua = [...tiket.values()];
      const asalId = tiket.get(tiketId)?.asalTiketId;
      return {
        asal: (asalId && tiket.get(asalId)) || null,
        turunan: semua.filter((t) => t.asalTiketId === tiketId),
      };
    },
    async buatTiket(input) {
      dibuat.push(input);
      urut += 1;
      const id = `baru-${urut}`;
      tiket.set(
        id,
        tiketFake({
          id,
          laci: input.laci,
          jenisPermintaan: input.jenisPermintaan ?? null,
          kategoriPerubahanData: input.kategoriPerubahanData ?? null,
          asalTiketId: input.asalTiketId ?? null,
          judul: input.judul,
          pemilikPegawaiId: input.pemilikPegawaiId,
          satkerId: input.satkerId,
          jalur: input.jalur,
          dikecualikanPegawaiIds: [...input.dikecualikanPegawaiIds],
        }),
      );
      if (input.suratTugas) suratTugas.set(id, dariRow(input.suratTugas));
      return { id };
    },
    async muatSuratTugas(tiketId) {
      return suratTugas.get(tiketId) ?? null;
    },
    async ubahSuratTugas(input) {
      const t = tiket.get(input.tiketId);
      const lama = suratTugas.get(input.tiketId);
      if (!t || !lama || t.status !== "TERBUKA") return false;
      diubah.push(input);
      t.judul = input.judul;
      suratTugas.set(input.tiketId, { ...lama, ...input.data });
      return true;
    },
    async ubahSuratTugasPetugas(input) {
      const t = tiket.get(input.tiketId);
      const lama = suratTugas.get(input.tiketId);
      if (!t || !lama || t.status !== "DIPROSES" || lama.siapTtdPada) return false;
      diubahPetugas.push(input);
      suratTugas.set(input.tiketId, { ...lama, ...input.data, ...input.petugas });
      return true;
    },
    async kunciSuratTugas(input) {
      const t = tiket.get(input.tiketId);
      const lama = suratTugas.get(input.tiketId);
      if (!t || !lama || t.status !== "DIPROSES" || lama.siapTtdPada) return false;
      if (lama.nomor !== input.nomorDibaca || lama.tanggalSurat !== input.tanggalSuratDibaca) return false;
      dikunci.push(input);
      suratTugas.set(input.tiketId, {
        ...lama,
        penerima: input.penerima,
        penandatanganPegawaiId: input.penandatanganPegawaiId,
        penandatanganSebutan: input.penandatanganSebutan,
        penandatanganNama: input.penandatanganNama,
        siapTtdPada: input.pada,
      });
      return true;
    },
    async bukaKunciSuratTugas(input) {
      const t = tiket.get(input.tiketId);
      const lama = suratTugas.get(input.tiketId);
      if (!t || !lama || t.status !== "DIPROSES" || !lama.siapTtdPada) return false;
      dibukaKunci.push(input.tiketId);
      suratTugas.set(input.tiketId, { ...lama, siapTtdPada: null, penandatanganNama: null });
      return true;
    },
    async selesaikanSuratTugas(input) {
      const t = tiket.get(input.tiketId);
      const lama = suratTugas.get(input.tiketId);
      if (!t || !lama || t.status !== "DIPROSES") return false;
      if (lama.siapTtdPada?.getTime() !== input.siapTtdPadaDibaca.getTime()) return false;
      diselesaikan.push(input);
      t.status = "DIKABULKAN";
      t.ditutupPada = input.pada;
      return true;
    },
    async tulisPadaTiketTerbuka(input) {
      const t = tiket.get(input.tiketId);
      const statusCocok =
        input.entri.jenis === "PERUBAHAN_STATUS"
          ? t?.status === input.entri.statusLama
          : t && STATUS_AKTIF.includes(t.status);
      if (!t || !statusCocok) return null;
      tulis.push(input);
      if (input.set.status) t.status = input.set.status;
      urut += 1;
      return { entriId: `entri-${urut}` };
    },
    async ambilLampiran(tiketId, lampiranId) {
      return lampiran[`${tiketId}/${lampiranId}`] ?? null;
    },
    async tandaiDibaca(tiketId, pegawaiId, pada) {
      dibaca.push({ tiketId, pegawaiId, pada });
    },
    async hitungPemberitahuan() {
      return hitung;
    },
  };
  return { store, tiket, tulis, dibuat, dibaca, daftarArgs, suratTugas, diubah, diubahPetugas, dikunci, dibukaKunci, diselesaikan };
}

export function lampiranFake(sebagian: Partial<LampiranBaru> = {}): LampiranBaru {
  return {
    namaTampil: "sk.pdf",
    mimeType: "application/pdf",
    ukuran: 5,
    sha256: "0".repeat(64),
    isi: new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d]),
    ...sebagian,
  };
}

export const JAM_TETAP = new Date("2026-10-15T03:00:00Z");
export const jam = () => JAM_TETAP;
