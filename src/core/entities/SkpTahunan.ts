export interface SkpTahunanProps {
  id: string;
  pegawaiId: string;
  tahun: number;
  predikatSkpId: string;
  createdAt: Date;
  updatedAt: Date;
}

export class SkpTahunan {
  private constructor(private readonly props: SkpTahunanProps) {}

  static reconstitute(props: SkpTahunanProps): SkpTahunan {
    return new SkpTahunan(props);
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
  get predikatSkpId(): string {
    return this.props.predikatSkpId;
  }
  get createdAt(): Date {
    return this.props.createdAt;
  }
  get updatedAt(): Date {
    return this.props.updatedAt;
  }

  toJSON(): SkpTahunanProps {
    return { ...this.props };
  }
}
