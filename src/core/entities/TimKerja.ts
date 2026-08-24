export interface TimKerjaProps {
  id: string;
  unitKerjaId: string;
  fungsiTimId: string;
  nama: string;
  deskripsi: string | null;
  kodeEksternal: string | null;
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
  get unitKerjaId(): string {
    return this.props.unitKerjaId;
  }
  get fungsiTimId(): string {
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
