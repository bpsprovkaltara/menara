import type { ModulPoin } from "@/generated/prisma/client";

export interface RekomendasiKepalaProps {
  id: string;
  pegawaiId: string;
  periode: string;
  modul: ModulPoin;
  pengusulId: string;
  catatan: string | null;
  createdAt: Date;
  updatedAt: Date;
  // Denormalized display fields (populated by repo queries with includes)
  pegawaiNama?: string | null;
  pengusulNama?: string | null;
}

export class RekomendasiKepala {
  private constructor(private readonly props: RekomendasiKepalaProps) {}

  static reconstitute(props: RekomendasiKepalaProps): RekomendasiKepala {
    return new RekomendasiKepala(props);
  }

  get id(): string { return this.props.id; }
  get pegawaiId(): string { return this.props.pegawaiId; }
  get periode(): string { return this.props.periode; }
  get modul(): ModulPoin { return this.props.modul; }
  get pengusulId(): string { return this.props.pengusulId; }
  get catatan(): string | null { return this.props.catatan; }
  get createdAt(): Date { return this.props.createdAt; }
  get updatedAt(): Date { return this.props.updatedAt; }
  get pegawaiNama(): string | null | undefined { return this.props.pegawaiNama; }
  get pengusulNama(): string | null | undefined { return this.props.pengusulNama; }

  toJSON(): RekomendasiKepalaProps {
    return { ...this.props };
  }
}
