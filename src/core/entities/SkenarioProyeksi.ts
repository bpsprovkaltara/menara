import type { JenisSkenario } from "@/generated/prisma/client";

export interface DetailSkenarioProps {
  id: string;
  skenarioId: string;
  tahun: number;
  bulan: number;
  predikatSkpId: string | null;
  akManual: number | null;
}

export interface SkenarioProyeksiProps {
  id: string;
  pegawaiId: string;
  nama: string;
  jenis: JenisSkenario;
  tahunMulai: number;
  bulanMulai: number;
  predikatAsumsiId: string | null;
  catatan: string | null;
  createdBy: string | null;
  createdAt: Date;
  updatedAt: Date;
  details: DetailSkenarioProps[];
}

export class SkenarioProyeksi {
  private constructor(private readonly props: SkenarioProyeksiProps) {}

  static reconstitute(props: SkenarioProyeksiProps): SkenarioProyeksi {
    return new SkenarioProyeksi(props);
  }

  get id(): string { return this.props.id; }
  get pegawaiId(): string { return this.props.pegawaiId; }
  get nama(): string { return this.props.nama; }
  get jenis(): JenisSkenario { return this.props.jenis; }
  get tahunMulai(): number { return this.props.tahunMulai; }
  get bulanMulai(): number { return this.props.bulanMulai; }
  get predikatAsumsiId(): string | null { return this.props.predikatAsumsiId; }
  get catatan(): string | null { return this.props.catatan; }
  get createdBy(): string | null { return this.props.createdBy; }
  get createdAt(): Date { return this.props.createdAt; }
  get updatedAt(): Date { return this.props.updatedAt; }
  get details(): DetailSkenarioProps[] { return this.props.details; }

  toJSON(): SkenarioProyeksiProps {
    return { ...this.props, details: [...this.props.details] };
  }
}

export type { JenisSkenario };
