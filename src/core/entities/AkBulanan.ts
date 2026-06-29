import type { SumberAk } from "@/generated/prisma/client";

export interface AkBulananProps {
  id: string;
  pegawaiId: string;
  tahun: number;
  bulan: number;
  predikatSkpId: string | null;
  akManual: number | null;
  akFinal: number;
  sumberAk: SumberAk;
  catatan: string | null;
  createdBy: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export class AkBulanan {
  private constructor(private readonly props: AkBulananProps) {}

  static reconstitute(props: AkBulananProps): AkBulanan {
    return new AkBulanan(props);
  }

  get id(): string {
    return this.props.id;
  }
  get pegawaiId(): string {
    return this.props.pegawaiId;
  }
  get tahun(): number {
    return this.props.tahun;
  }
  get bulan(): number {
    return this.props.bulan;
  }
  get predikatSkpId(): string | null {
    return this.props.predikatSkpId;
  }
  get akManual(): number | null {
    return this.props.akManual;
  }
  get akFinal(): number {
    return this.props.akFinal;
  }
  get sumberAk(): SumberAk {
    return this.props.sumberAk;
  }
  get catatan(): string | null {
    return this.props.catatan;
  }
  get createdBy(): string | null {
    return this.props.createdBy;
  }
  get createdAt(): Date {
    return this.props.createdAt;
  }
  get updatedAt(): Date {
    return this.props.updatedAt;
  }

  toJSON(): AkBulananProps {
    return { ...this.props };
  }
}
