import { StatusPengisian } from "@/generated/prisma/client";

export interface PenugasanJabatanProps {
  id: string;
  formasiJabatanId: string;
  pegawaiId: string;
  statusPengisian: StatusPengisian;
  tglMulai: Date | null;
  tglSelesai: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export class PenugasanJabatan {
  private constructor(private readonly props: PenugasanJabatanProps) {}

  static reconstitute(props: PenugasanJabatanProps): PenugasanJabatan {
    return new PenugasanJabatan(props);
  }

  get id(): string {
    return this.props.id;
  }
  get formasiJabatanId(): string {
    return this.props.formasiJabatanId;
  }
  get pegawaiId(): string {
    return this.props.pegawaiId;
  }
  get statusPengisian(): StatusPengisian {
    return this.props.statusPengisian;
  }
  get tglMulai(): Date | null {
    return this.props.tglMulai;
  }
  get tglSelesai(): Date | null {
    return this.props.tglSelesai;
  }
  get createdAt(): Date {
    return this.props.createdAt;
  }
  get updatedAt(): Date {
    return this.props.updatedAt;
  }

  /** Penugasan dianggap aktif selama belum punya tanggal selesai. */
  get aktif(): boolean {
    return this.props.tglSelesai === null;
  }

  toJSON(): PenugasanJabatanProps & { aktif: boolean } {
    return { ...this.props, aktif: this.aktif };
  }
}
