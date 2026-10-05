export interface TiketPesanProps {
  id: string;
  tiketId: string;
  pengirimId: string;
  isi: string;
  createdAt: Date;
}

export class TiketPesan {
  private constructor(private readonly props: TiketPesanProps) {}

  static reconstitute(props: TiketPesanProps): TiketPesan {
    return new TiketPesan(props);
  }

  static create(
    props: Omit<TiketPesanProps, "id" | "createdAt"> & { id: string }
  ): TiketPesan {
    return new TiketPesan({ ...props, createdAt: new Date() });
  }

  get id(): string {
    return this.props.id;
  }
  get tiketId(): string {
    return this.props.tiketId;
  }
  get pengirimId(): string {
    return this.props.pengirimId;
  }
  get isi(): string {
    return this.props.isi;
  }
  get createdAt(): Date {
    return this.props.createdAt;
  }

  toJSON(): TiketPesanProps {
    return { ...this.props };
  }
}
