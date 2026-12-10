import type { DomainError } from "@/core/errors/domain-error";
import type {
  EntriRow,
  TiketRingkasTautan,
  TiketRow,
} from "@/core/repositories/ITiketStore";
import type { SuratTugasRow } from "@/core/services/surat-tugas";
import { bolehMelihatTiket, gerbangAntrean } from "@/core/services/gerbang-layanan";
import {
  bolehMembalasTiket,
  catatanWajib,
  transisiTersedia,
  type StatusTiket,
} from "@/core/services/tiket-transisi";
import { ok, type Result } from "@/shared-kernel/result";
import type { DepsTiket } from "./deps";
import { GERBANG_TERTUTUP, muatTiketBerizin, type PeranSaya } from "./muat-tiket-berizin";

export interface DetailTiket {
  tiket: TiketRow;
  utas: EntriRow[];
  peranSaya: PeranSaya;
  bolehMembalas: boolean;
  transisi: Array<{ ke: StatusTiket; catatanWajib: boolean }>;
  /** Penjawab konsultasi TERBUKA dapat membuka permintaan darinya (R2). */
  bolehBukaPermintaan: boolean;
  /** NIP pegawai dikosongkan untuk pemilik: ia dapat memilih pegawai mana pun. */
  suratTugas: SuratTugasRow | null;
  bolehUbahSuratTugas: boolean;
  /** Hanya tautan yang boleh dilihat pembaca ini. */
  tautan: { asal: TiketRingkasTautan | null; turunan: TiketRingkasTautan[] };
  /** Gerbang satker tiket tanpa petugas: UI menampilkan penjelasan (spec §8.1). */
  gerbangKosong: boolean;
}

export class GetTiket {
  constructor(private readonly deps: DepsTiket) {}

  async execute(input: {
    userId: string;
    tiketId: string;
  }): Promise<Result<DetailTiket, DomainError>> {
    const berizin = await muatTiketBerizin(this.deps, input.userId, input.tiketId);
    if (!berizin.ok) return berizin;
    const { tiket, gerbang, pembaca, peranSaya } = berizin.value;

    const [utas, tautan] = await Promise.all([
      this.deps.tiket.muatUtas(tiket.id),
      this.deps.tiket.muatTautan(tiket.id),
    ]);
    // Tautan biasanya satu satker dengan tiket ini; gerbang satker lain dimuat bila perlu.
    const gerbangPer = new Map([[tiket.satkerId, gerbang]]);
    const terlihat = async (t: TiketRingkasTautan) => {
      let g = gerbangPer.get(t.satkerId);
      if (!g) {
        const konteks = await this.deps.gerbang.muatKonteks(t.satkerId);
        g = konteks ? gerbangAntrean(konteks) : GERBANG_TERTUTUP;
        gerbangPer.set(t.satkerId, g);
      }
      return bolehMelihatTiket(t, pembaca, g);
    };
    const asal = tautan.asal && (await terlihat(tautan.asal)) ? tautan.asal : null;
    const turunan: TiketRingkasTautan[] = [];
    for (const t of tautan.turunan) if (await terlihat(t)) turunan.push(t);

    const aktor = peranSaya === "PEMBACA" ? null : peranSaya;
    let suratTugas =
      tiket.jenisPermintaan === "SURAT_TUGAS" ? await this.deps.tiket.muatSuratTugas(tiket.id) : null;
    if (suratTugas && peranSaya === "PEMILIK") {
      suratTugas = {
        ...suratTugas,
        penerima: suratTugas.penerima.map((p) =>
          p.jenis === "PEGAWAI" ? { ...p, nomorInduk: null } : p,
        ),
      };
    }
    return ok({
      tiket,
      utas,
      peranSaya,
      bolehMembalas: peranSaya !== "PEMBACA" && bolehMembalasTiket(tiket.status),
      transisi: transisiTersedia(tiket.laci, tiket.jenisPermintaan, tiket.status, aktor).map(
        (ke) => ({ ke, catatanWajib: catatanWajib(tiket.laci, tiket.jenisPermintaan, ke) }),
      ),
      bolehBukaPermintaan:
        peranSaya === "PENJAWAB" && tiket.laci === "KONSULTASI" && tiket.status === "TERBUKA",
      suratTugas,
      bolehUbahSuratTugas:
        suratTugas !== null && peranSaya === "PEMILIK" && tiket.status === "TERBUKA",
      tautan: { asal, turunan },
      // Gerbang satker hanya menjawab jalur SATKER; jalur PROVINSI tidak terpengaruh (§8.1).
      gerbangKosong: tiket.jalur === "SATKER" && gerbang.petugas.length === 0,
    });
  }
}
