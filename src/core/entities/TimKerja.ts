import type { JenisSatker } from "@/generated/prisma/enums";

export interface TimKerjaProps {
  id: string;
  fungsiTimId: string | null;
  nama: string;
  deskripsi: string | null;
  kodeEksternal: string | null;
  jabatanKetuaId: string | null;
  berlakuPadaJenisSatker: JenisSatker[];
  jabatanPenugasanIds: string[];
  tglMulai: Date | null;
  tglSelesai: Date | null;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}

export class TimKerja {
  private constructor(private readonly props: TimKerjaProps) {}

  static reconstitute(props: TimKerjaProps): TimKerja {
    return new TimKerja(props);
  }

  get id(): string {
    return this.props.id;
  }
  get fungsiTimId(): string | null {
    return this.props.fungsiTimId;
  }
  get nama(): string {
    return this.props.nama;
  }
  get deskripsi(): string | null {
    return this.props.deskripsi;
  }
  get kodeEksternal(): string | null {
    return this.props.kodeEksternal;
  }
  get jabatanKetuaId(): string | null {
    return this.props.jabatanKetuaId;
  }
  get berlakuPadaJenisSatker(): JenisSatker[] {
    return this.props.berlakuPadaJenisSatker;
  }
  get jabatanPenugasanIds(): string[] {
    return this.props.jabatanPenugasanIds;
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
  get deletedAt(): Date | null {
    return this.props.deletedAt;
  }

  toJSON(): TimKerjaProps {
    return { ...this.props };
  }
}
