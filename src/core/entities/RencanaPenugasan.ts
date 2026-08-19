import { JenisRencana } from "@/generated/prisma/client";

export interface RencanaPenugasanProps {
  id: string;
  tahun: number;
  jenis: JenisRencana;
  pegawaiId: string | null;
  formasiJabatanId: string | null;
  /** null hanya untuk baris lama sebelum konsep periode ada. */
  periodeId: string | null;
  tanggalEfektif: Date | null;
  jumlah: number;
  catatan: string | null;
  createdById: string | null;
  realisasiPada: Date | null;
  realisasiPenugasanId: string | null;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}

export class RencanaPenugasan {
  private constructor(private readonly props: RencanaPenugasanProps) {}

  static reconstitute(props: RencanaPenugasanProps): RencanaPenugasan {
    return new RencanaPenugasan(props);
  }

  get id(): string {
    return this.props.id;
  }
  get tahun(): number {
    return this.props.tahun;
  }
  get jenis(): JenisRencana {
    return this.props.jenis;
  }
  get pegawaiId(): string | null {
    return this.props.pegawaiId;
  }
  get formasiJabatanId(): string | null {
    return this.props.formasiJabatanId;
  }
  get periodeId(): string | null {
    return this.props.periodeId;
  }
  get tanggalEfektif(): Date | null {
    return this.props.tanggalEfektif;
  }
  get jumlah(): number {
    return this.props.jumlah;
  }
  get catatan(): string | null {
    return this.props.catatan;
  }
  get createdById(): string | null {
    return this.props.createdById;
  }
  get realisasiPada(): Date | null {
    return this.props.realisasiPada;
  }
  get realisasiPenugasanId(): string | null {
    return this.props.realisasiPenugasanId;
  }
  get createdAt(): Date {
    return this.props.createdAt;
  }
  get updatedAt(): Date {
    return this.props.updatedAt;
  }
  get deletedAt(): Date | null {
    return this.props.deletedAt;
  }

  toJSON(): RencanaPenugasanProps {
    return { ...this.props };
  }
}
