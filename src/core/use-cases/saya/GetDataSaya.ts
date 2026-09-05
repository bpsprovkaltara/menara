import type {
  DokumenSayaRow,
  IDataSayaPageQuery,
  PenetapanPakSayaRow,
  ProfilSaya,
  RiwayatJabatanSayaRow,
  UsulanSayaTerbaru,
} from "@/core/repositories/IDataSayaPageQuery";
import type { HitungProyeksiPAK } from "@/core/use-cases/pak/HitungProyeksiPAK";
import type { ProyeksiPAKResult } from "@/core/use-cases/pak/HitungProyeksiPAK";
import type { DomainError } from "@/core/errors/domain-error";
import { ok, type Result } from "@/shared-kernel/result";

export interface DataSayaPageData {
  pegawai: ProfilSaya | null;
  riwayatJabatan: { rows: RiwayatJabatanSayaRow[]; total: number };
  dokumen: DokumenSayaRow[];
  penetapan: { rows: PenetapanPakSayaRow[]; total: number };
  usulanTerbaru: UsulanSayaTerbaru | null;
  /** null bila pegawai belum punya baseline PAK lengkap — kartu disembunyikan. */
  proyeksi: ProyeksiPAKResult | null;
}

/** Data halaman Data Saya: profil + riwayat + dokumen + PAK + usulan. */
export class GetDataSaya {
  constructor(
    private readonly query: IDataSayaPageQuery,
    private readonly proyeksiPak: HitungProyeksiPAK
  ) {}

  async execute(input: {
    pegawaiId: string;
    tahun: number;
    riwayatSkip: number;
    riwayatTake: number;
    penetapanSkip: number;
    penetapanTake: number;
  }): Promise<Result<DataSayaPageData, DomainError>> {
    const [
      pegawai,
      riwayatJabatan,
      dokumen,
      penetapan,
      usulanTerbaru,
      proyeksi,
    ] = await Promise.all([
      this.query.findProfilSaya(input.pegawaiId),
      this.query.findRiwayatJabatanPaged(
        input.pegawaiId,
        input.riwayatSkip,
        input.riwayatTake
      ),
      this.query.listDokumen(input.pegawaiId),
      this.query.findPenetapanPakPaged(
        input.pegawaiId,
        input.penetapanSkip,
        input.penetapanTake
      ),
      this.query.findUsulanTerbaru(input.pegawaiId),
      this.proyeksiPak
        .execute(input.pegawaiId, input.tahun)
        .then((r) => (r.ok ? r.value : Promise.reject(r.error)))
        .catch(() => null),
    ]);
    return ok({
      pegawai,
      riwayatJabatan,
      dokumen,
      penetapan,
      usulanTerbaru,
      proyeksi,
    });
  }
}
