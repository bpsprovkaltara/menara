import {
  AuthorizationError,
  ConflictError,
  ValidationError,
  type DomainError,
} from "@/core/errors/domain-error";
import { MENGINGAT_BAWAAN, MENIMBANG_BAWAAN, TEKS_SURAT_TUGAS_DIAJUKAN, type IsianSuratTugas, type SuratTugasRow } from "@/core/services/surat-tugas";
import { periksaUkuranDanJumlah } from "@/shared/utils/lampiran";
import { susunSuratTugas } from "./susun-surat-tugas";
import {
  bolehMenjawabTiket,
  gerbangAntrean,
  tetapkanJalurTiket,
} from "@/core/services/gerbang-layanan";
import type { LampiranBaru } from "@/core/repositories/ITiketStore";
import type { KategoriPerubahanData } from "@/core/services/tiket-transisi";
import { err, ok, type Result } from "@/shared-kernel/result";
import { jamSekarang, periksaPesan, type DepsTiket } from "./deps";

/** Jenis tiket baru. Bentuk union menjamin kategori hanya ada (dan wajib) untuk perubahan data. */
export type JenisTiketBaru =
  | { laci: "KONSULTASI" }
  | {
      laci: "PERMINTAAN";
      jenisPermintaan: "PERUBAHAN_DATA";
      kategoriPerubahanData: KategoriPerubahanData;
    }
  | { laci: "PERMINTAAN"; jenisPermintaan: "SALINAN_SK" | "PERMINTAAN_SK" };

/** Surat tugas hanya diajukan pemohon sendiri, tidak dibuka dari konsultasi. */
type JenisSuratTugas = { laci: "PERMINTAAN"; jenisPermintaan: "SURAT_TUGAS" };

export function uraikanJenis(jenis: JenisTiketBaru | JenisSuratTugas) {
  return {
    laci: jenis.laci,
    jenisPermintaan: jenis.laci === "PERMINTAAN" ? jenis.jenisPermintaan : null,
    kategoriPerubahanData:
      "kategoriPerubahanData" in jenis ? jenis.kategoriPerubahanData : null,
  };
}

export type BuatTiketInput = {
  userId: string;
  uraian: string | null;
  kirimKeProvinsi: boolean;
  lampiran?: readonly LampiranBaru[];
} & ((JenisTiketBaru & { judul: string }) | (JenisSuratTugas & { suratTugas: IsianSuratTugas }));

function tertutup(alasan: string, pesan: string) {
  return err(new ConflictError(pesan, { alasan }));
}

/** Urutan syarat spec §8.3. Store hanya dipanggil bila semua syarat lolos. */
export class BuatTiket {
  constructor(private readonly deps: DepsTiket) {}

  async execute(input: BuatTiketInput): Promise<Result<{ id: string }, DomainError>> {
    const lampiran = input.lampiran ?? [];
    // Surat tugas boleh tanpa uraian; batas lampiran tetap berlaku.
    const suratMasuk = "suratTugas" in input ? input.suratTugas : null;
    const galatLampiran = suratMasuk ? periksaUkuranDanJumlah(lampiran) : null;
    if (galatLampiran) {
      return err(new ValidationError(galatLampiran.pesan, { alasan: galatLampiran.alasan }));
    }
    const pesanSalah = suratMasuk ? null : periksaPesan(input.uraian, lampiran);
    if (pesanSalah) return err(pesanSalah);

    const pembaca = await this.deps.pembaca.muatPembaca(input.userId);
    const { pegawaiId, satkerId } = pembaca;
    if (pegawaiId === null) {
      return err(new AuthorizationError("Akun ini tidak tertaut data pegawai"));
    }

    const konteks = satkerId ? await this.deps.gerbang.muatKonteks(satkerId) : null;
    if (!satkerId || !konteks) {
      return tertutup("SATKER_TIDAK_TERDATA", "Satuan kerja Anda belum terdata");
    }
    const gerbang = gerbangAntrean(konteks);
    if (!gerbang.terbuka) {
      return tertutup(gerbang.alasan, "Layanan untuk satuan kerja Anda belum dibuka");
    }

    const ringkas = tetapkanJalurTiket({
      pemilikPegawaiId: pegawaiId,
      kirimKeProvinsi: input.kirimKeProvinsi,
      gerbang,
    });
    const kandidat = await this.deps.pembaca.muatKandidatPenjawab(
      gerbang.petugas.map((p) => p.pegawaiId),
    );
    // Gerbang yang dipakai selalu gerbang satker tiket (spec §8.3 butir 5).
    if (!kandidat.some((k) => bolehMenjawabTiket(ringkas, k, gerbang))) {
      return tertutup(
        "LAYANAN_BELUM_DAPAT_MENJAWAB",
        "Belum ada petugas yang dapat menjawab tiket ini",
      );
    }

    let judul: string;
    let uraian = input.uraian;
    let suratTugas: SuratTugasRow | undefined;
    if ("suratTugas" in input) {
      const susunan = await susunSuratTugas(this.deps.pembaca, input.suratTugas);
      if (!susunan.ok) return susunan;
      judul = susunan.value.judul;
      suratTugas = { ...susunan.value.data, menimbang: MENIMBANG_BAWAAN, mengingat: [...MENGINGAT_BAWAAN] };
      if (!uraian && lampiran.length === 0) uraian = TEKS_SURAT_TUGAS_DIAJUKAN;
    } else {
      judul = input.judul;
    }

    const jenis = uraikanJenis(input);
    const hasil = await this.deps.tiket.buatTiket({
      ...jenis,
      asalTiketId: null,
      judul,
      uraian,
      suratTugas,
      pemilikPegawaiId: pegawaiId,
      dibuatOlehPegawaiId: pegawaiId,
      satkerId,
      jalur: ringkas.jalur,
      dikecualikanPegawaiIds: ringkas.dikecualikanPegawaiIds,
      lampiran,
      pada: jamSekarang(this.deps),
      audit: {
        actorUserId: input.userId,
        action: "CREATE",
        before: null,
        after: { laci: jenis.laci, jenisPermintaan: jenis.jenisPermintaan },
      },
    });
    return ok(hasil);
  }
}
