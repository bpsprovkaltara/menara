export interface PenetapanPakProps {
  id: string;
  pegawaiId: string;
  golonganId: string | null;
  tanggalPak: Date;
  nilaiPakLama: number;
  nilaiAkIntegrasi: number;
  bahanDinilai: string | null;
  createdAt: Date;
  updatedAt: Date;
}

/** Field yang boleh diubah lewat `update()`. */
type PenetapanPakEditableFields = Pick<
  PenetapanPakProps,
  | "golonganId"
  | "tanggalPak"
  | "nilaiPakLama"
  | "nilaiAkIntegrasi"
  | "bahanDinilai"
>;

export class PenetapanPak {
  private constructor(private readonly props: PenetapanPakProps) {}

  static create(
    props: Omit<PenetapanPakProps, "createdAt" | "updatedAt">
  ): PenetapanPak {
    return new PenetapanPak({
      ...props,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
  }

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

  /** Nilai PAK awal proyeksi = nilai_pak_lama + nilai_ak_integrasi. */
  get nilaiPakAwal(): number {
    return this.props.nilaiPakLama + this.props.nilaiAkIntegrasi;
  }

  update(data: Partial<PenetapanPakEditableFields>): PenetapanPak {
    return new PenetapanPak({
      ...this.props,
      ...data,
      updatedAt: new Date(),
    });
  }

  toJSON(): PenetapanPakProps & { nilaiPakAwal: number } {
    return { ...this.props, nilaiPakAwal: this.nilaiPakAwal };
  }
}
