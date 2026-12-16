import type { JenisSatker } from "@/generated/prisma/enums";

export interface UnitKerjaProps {
  id: string;
  code: string;
  name: string;
  level: number;
  parentId: string | null;
  kepalaId: string | null;
  sortOrder: number;
  // Atribut satker (kodeBps, jenisSatker) dan kunci SIMPEG (kodeOrg, wilayah).
  kodeBps: string | null;
  kodeOrg: string | null;
  jenisSatker: JenisSatker | null;
  wilayah: string | null;
  jabatanKepalaId: string | null;
  kotaPenetapan: string | null;
  createdById: string | null;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}

export class UnitKerja {
  private constructor(private readonly props: UnitKerjaProps) {}

  static reconstitute(props: UnitKerjaProps): UnitKerja {
    return new UnitKerja(props);
  }

  get id(): string {
    return this.props.id;
  }

  get code(): string {
    return this.props.code;
  }

  get name(): string {
    return this.props.name;
  }

  get level(): number {
    return this.props.level;
  }

  get parentId(): string | null {
    return this.props.parentId;
  }

  get kepalaId(): string | null {
    return this.props.kepalaId;
  }

  get sortOrder(): number {
    return this.props.sortOrder;
  }

  get kodeBps(): string | null {
    return this.props.kodeBps;
  }

  get kodeOrg(): string | null {
    return this.props.kodeOrg;
  }

  get jenisSatker(): JenisSatker | null {
    return this.props.jenisSatker;
  }

  get wilayah(): string | null {
    return this.props.wilayah;
  }

  get jabatanKepalaId(): string | null {
    return this.props.jabatanKepalaId;
  }

  get kotaPenetapan(): string | null {
    return this.props.kotaPenetapan;
  }

  get createdById(): string | null {
    return this.props.createdById;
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

  toJSON(): UnitKerjaProps {
    return { ...this.props };
  }
}
