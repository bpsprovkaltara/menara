export interface PenetapanPakProps {
  id: string;
  pegawaiId: string;
  golonganId: string | null;
  tanggalPak: Date;
  periodeAkhir: Date;
  nilaiAkKumulatif: number;
  targetAkSnapshot: number | null;
  basisAk: "ABSOLUT" | "KONVERSI";
  sumberData: "LEGACY" | "MANUAL" | "EXCEL_IMPORT";
  pegawaiNipSnapshot: string;
  pegawaiNamaSnapshot: string;
  jenjangNamaSnapshot: string | null;
  golonganKodeSnapshot: string;
  koefisienTahunanSnapshot: number | null;
  akFungsionalGabunganSnapshot: string | null;
  sourceSheet: string | null;
  sourceRow: number | null;
  nilaiPakLama: number;
  nilaiAkIntegrasi: number;
  bahanDinilai: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export class PenetapanPak {
  private constructor(private readonly props: PenetapanPakProps) {}

  static reconstitute(props: PenetapanPakProps): PenetapanPak {
    return new PenetapanPak(props);
  }

  get id(): string {
    return this.props.id;
  }
  get pegawaiId(): string {
    return this.props.pegawaiId;
  }
  get golonganId(): string | null {
    return this.props.golonganId;
  }
  get tanggalPak(): Date {
    return this.props.tanggalPak;
  }
  get periodeAkhir(): Date {
    return this.props.periodeAkhir;
  }
  get nilaiAkKumulatif(): number {
    return this.props.nilaiAkKumulatif;
  }
  get targetAkSnapshot(): number | null {
    return this.props.targetAkSnapshot;
  }
  get basisAk(): "ABSOLUT" | "KONVERSI" {
    return this.props.basisAk;
  }
  get sumberData(): "LEGACY" | "MANUAL" | "EXCEL_IMPORT" {
    return this.props.sumberData;
  }
  get nilaiPakLama(): number {
    return this.props.nilaiPakLama;
  }
  get nilaiAkIntegrasi(): number {
    return this.props.nilaiAkIntegrasi;
  }
  get bahanDinilai(): string | null {
    return this.props.bahanDinilai;
  }
  get createdAt(): Date {
    return this.props.createdAt;
  }
  get updatedAt(): Date {
    return this.props.updatedAt;
  }

  /** Nilai PAK kumulatif kanonis pada akhir periode anchor. */
  get nilaiPakAwal(): number {
    return this.props.nilaiAkKumulatif;
  }

  toJSON(): PenetapanPakProps & { nilaiPakAwal: number } {
    return { ...this.props, nilaiPakAwal: this.nilaiPakAwal };
  }
}
