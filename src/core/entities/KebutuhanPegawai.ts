/**
 * Rincian kebutuhan per jenjang jabatan — value object di dalam
 * agregat `KebutuhanPegawai`, bukan entity tersendiri.
 */
export interface KebutuhanPegawaiDetailItem {
  id: string;
  jenjangJabatanId: string;
  jumlah: number;
}

export interface KebutuhanPegawaiProps {
  id: string;
  formasiJabatanId: string;
  tahun: number;
  kebutuhan: number;
  detail: KebutuhanPegawaiDetailItem[];
  createdAt: Date;
  updatedAt: Date;
}

export class KebutuhanPegawai {
  private constructor(private readonly props: KebutuhanPegawaiProps) {}

  static reconstitute(props: KebutuhanPegawaiProps): KebutuhanPegawai {
    return new KebutuhanPegawai(props);
  }

  get id(): string {
    return this.props.id;
  }
  get formasiJabatanId(): string {
    return this.props.formasiJabatanId;
  }
  get tahun(): number {
    return this.props.tahun;
  }
  get kebutuhan(): number {
    return this.props.kebutuhan;
  }
  get detail(): KebutuhanPegawaiDetailItem[] {
    return this.props.detail;
  }
  get createdAt(): Date {
    return this.props.createdAt;
  }
  get updatedAt(): Date {
    return this.props.updatedAt;
  }

  toJSON(): KebutuhanPegawaiProps {
    return { ...this.props };
  }
}
