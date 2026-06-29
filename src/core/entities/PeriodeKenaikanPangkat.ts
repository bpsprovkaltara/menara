export interface PeriodeKenaikanPangkatProps {
  id: string;
  tahun: number;
  nama: string;
  tanggalEfektif: Date;
  aktif: boolean;
  catatan: string | null;
  createdBy: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export class PeriodeKenaikanPangkat {
  private constructor(private readonly props: PeriodeKenaikanPangkatProps) {}

  static reconstitute(props: PeriodeKenaikanPangkatProps): PeriodeKenaikanPangkat {
    return new PeriodeKenaikanPangkat(props);
  }

  get id(): string { return this.props.id; }
  get tahun(): number { return this.props.tahun; }
  get nama(): string { return this.props.nama; }
  get tanggalEfektif(): Date { return this.props.tanggalEfektif; }
  get aktif(): boolean { return this.props.aktif; }
  get catatan(): string | null { return this.props.catatan; }
  get createdBy(): string | null { return this.props.createdBy; }
  get createdAt(): Date { return this.props.createdAt; }
  get updatedAt(): Date { return this.props.updatedAt; }

  /** bulan 1–12 diturunkan dari tanggalEfektif */
  get bulan(): number { return this.props.tanggalEfektif.getMonth() + 1; }

  toJSON(): PeriodeKenaikanPangkatProps {
    return { ...this.props };
  }
}
