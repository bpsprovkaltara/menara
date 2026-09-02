export interface JabatanPenugasanProps {
  id: string;
  kode: string;
  nama: string;
  deskripsi: string | null;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}

export class JabatanPenugasan {
  private constructor(private readonly props: JabatanPenugasanProps) {}

  static reconstitute(props: JabatanPenugasanProps): JabatanPenugasan {
    return new JabatanPenugasan(props);
  }

  get id(): string {
    return this.props.id;
  }
  get kode(): string {
    return this.props.kode;
  }
  get nama(): string {
    return this.props.nama;
  }
  get deskripsi(): string | null {
    return this.props.deskripsi;
  }
  get sortOrder(): number {
    return this.props.sortOrder;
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

  toJSON(): JabatanPenugasanProps {
    return { ...this.props };
  }
}
