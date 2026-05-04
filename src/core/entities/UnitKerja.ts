export interface UnitKerjaProps {
  id: string;
  code: string;
  name: string;
  level: number;
  parentId: string | null;
  kepalaId: string | null;
  sortOrder: number;
  createdById: string | null;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}

export class UnitKerja {
  private constructor(private readonly props: UnitKerjaProps) {}

  static create(props: Omit<UnitKerjaProps, "createdAt" | "updatedAt" | "deletedAt">): UnitKerja {
    return new UnitKerja({
      ...props,
      createdAt: new Date(),
      updatedAt: new Date(),
      deletedAt: null,
    });
  }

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

  update(data: Partial<Pick<UnitKerjaProps, "code" | "name" | "level" | "parentId" | "kepalaId" | "sortOrder">>): UnitKerja {
    return new UnitKerja({
      ...this.props,
      ...data,
      updatedAt: new Date(),
    });
  }

  softDelete(): UnitKerja {
    return new UnitKerja({
      ...this.props,
      deletedAt: new Date(),
      updatedAt: new Date(),
    });
  }

  toJSON(): UnitKerjaProps {
    return { ...this.props };
  }
}
