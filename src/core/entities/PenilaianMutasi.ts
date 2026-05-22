export interface PenilaianMutasiProps {
  id: string;
  pegawaiId: string;
  /** Periode penilaian, mis. "2026-S1". */
  periode: string;
  /** Total poin kelayakan — dihitung dari kriteria, hanya totalnya disimpan. */
  totalPoin: number;
  jenisMutasi: string | null;
  pengajuanMutasi: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export class PenilaianMutasi {
  private constructor(private readonly props: PenilaianMutasiProps) {}

  static reconstitute(props: PenilaianMutasiProps): PenilaianMutasi {
    return new PenilaianMutasi(props);
  }

  get id(): string {
    return this.props.id;
  }
  get pegawaiId(): string {
    return this.props.pegawaiId;
  }
  get periode(): string {
    return this.props.periode;
  }
  get totalPoin(): number {
    return this.props.totalPoin;
  }
  get jenisMutasi(): string | null {
    return this.props.jenisMutasi;
  }
  get pengajuanMutasi(): string | null {
    return this.props.pengajuanMutasi;
  }
  get createdAt(): Date {
    return this.props.createdAt;
  }
  get updatedAt(): Date {
    return this.props.updatedAt;
  }

  toJSON(): PenilaianMutasiProps {
    return { ...this.props };
  }
}
