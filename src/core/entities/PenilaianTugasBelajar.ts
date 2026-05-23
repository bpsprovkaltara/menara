export interface PenilaianTugasBelajarProps {
  id: string;
  pegawaiId: string;
  /** Periode penilaian, mis. "2026-S1". */
  periode: string;
  /** Total poin kelayakan — dihitung dari kriteria, hanya totalnya disimpan. */
  totalPoin: number;
  jenjangTujuan: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export class PenilaianTugasBelajar {
  private constructor(private readonly props: PenilaianTugasBelajarProps) {}

  static reconstitute(
    props: PenilaianTugasBelajarProps
  ): PenilaianTugasBelajar {
    return new PenilaianTugasBelajar(props);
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
  get jenjangTujuan(): string | null {
    return this.props.jenjangTujuan;
  }
  get createdAt(): Date {
    return this.props.createdAt;
  }
  get updatedAt(): Date {
    return this.props.updatedAt;
  }

  toJSON(): PenilaianTugasBelajarProps {
    return { ...this.props };
  }
}
