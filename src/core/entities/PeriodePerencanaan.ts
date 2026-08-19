export interface PeriodePerencanaanProps {
  id: string;
  tahun: number;
  semester: number;
  tanggalMulai: Date;
  tanggalSelesai: Date;
  finalisasiPada: Date | null;
  finalisasiOlehId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export class PeriodePerencanaan {
  private constructor(private readonly props: PeriodePerencanaanProps) {}

  static reconstitute(props: PeriodePerencanaanProps): PeriodePerencanaan {
    return new PeriodePerencanaan(props);
  }

  get id(): string {
    return this.props.id;
  }
  get tahun(): number {
    return this.props.tahun;
  }
  get semester(): number {
    return this.props.semester;
  }
  get tanggalMulai(): Date {
    return this.props.tanggalMulai;
  }
  get tanggalSelesai(): Date {
    return this.props.tanggalSelesai;
  }
  get finalisasiPada(): Date | null {
    return this.props.finalisasiPada;
  }
  get finalisasiOlehId(): string | null {
    return this.props.finalisasiOlehId;
  }
  get createdAt(): Date {
    return this.props.createdAt;
  }
  get updatedAt(): Date {
    return this.props.updatedAt;
  }

  /** urutan monoton untuk perbandingan lintas tahun+semester. */
  get urutan(): number {
    return this.props.tahun * 2 + (this.props.semester - 1);
  }

  toJSON(): PeriodePerencanaanProps {
    return { ...this.props };
  }
}
