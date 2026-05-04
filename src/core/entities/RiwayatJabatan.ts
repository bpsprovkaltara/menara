export interface RiwayatJabatanProps {
  id: string;
  pegawaiId: string;
  unitKerjaId: string;
  jabatan: string;
  golongan: string | null;
  tglMulai: Date;
  tglSelesai: Date | null;
  keterangan: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export class RiwayatJabatan {
  private constructor(private readonly props: RiwayatJabatanProps) {}

  static create(
    props: Omit<RiwayatJabatanProps, "createdAt" | "updatedAt">
  ): RiwayatJabatan {
    return new RiwayatJabatan({
      ...props,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
  }

  static reconstitute(props: RiwayatJabatanProps): RiwayatJabatan {
    return new RiwayatJabatan(props);
  }

  get id(): string {
    return this.props.id;
  }

  get pegawaiId(): string {
    return this.props.pegawaiId;
  }

  get unitKerjaId(): string {
    return this.props.unitKerjaId;
  }

  get jabatan(): string {
    return this.props.jabatan;
  }

  get golongan(): string | null {
    return this.props.golongan;
  }

  get tglMulai(): Date {
    return this.props.tglMulai;
  }

  get tglSelesai(): Date | null {
    return this.props.tglSelesai;
  }

  get keterangan(): string | null {
    return this.props.keterangan;
  }

  get createdAt(): Date {
    return this.props.createdAt;
  }

  get updatedAt(): Date {
    return this.props.updatedAt;
  }

  update(
    data: Partial<
      Pick<
        RiwayatJabatanProps,
        | "unitKerjaId"
        | "jabatan"
        | "golongan"
        | "tglMulai"
        | "tglSelesai"
        | "keterangan"
      >
    >
  ): RiwayatJabatan {
    return new RiwayatJabatan({
      ...this.props,
      ...data,
      updatedAt: new Date(),
    });
  }

  toJSON(): RiwayatJabatanProps {
    return { ...this.props };
  }
}
