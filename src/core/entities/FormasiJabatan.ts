import { JenisJabatan } from "@/generated/prisma/client";

export interface FormasiJabatanProps {
  id: string;
  satkerId: string;
  namaJabatan: string;
  jenisJabatan: JenisJabatan;
  jenjangJabatanId: string | null;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}

/** Field yang boleh diubah lewat `update()`. */
type FormasiJabatanEditableFields = Pick<
  FormasiJabatanProps,
  "satkerId" | "namaJabatan" | "jenisJabatan" | "jenjangJabatanId"
>;

export class FormasiJabatan {
  private constructor(private readonly props: FormasiJabatanProps) {}

  static create(
    props: Omit<FormasiJabatanProps, "createdAt" | "updatedAt" | "deletedAt">
  ): FormasiJabatan {
    return new FormasiJabatan({
      ...props,
      createdAt: new Date(),
      updatedAt: new Date(),
      deletedAt: null,
    });
  }

  static reconstitute(props: FormasiJabatanProps): FormasiJabatan {
    return new FormasiJabatan(props);
  }

  get id(): string {
    return this.props.id;
  }
  get satkerId(): string {
    return this.props.satkerId;
  }
  get namaJabatan(): string {
    return this.props.namaJabatan;
  }
  get jenisJabatan(): JenisJabatan {
    return this.props.jenisJabatan;
  }
  get jenjangJabatanId(): string | null {
    return this.props.jenjangJabatanId;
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

  update(data: Partial<FormasiJabatanEditableFields>): FormasiJabatan {
    return new FormasiJabatan({
      ...this.props,
      ...data,
      updatedAt: new Date(),
    });
  }

  softDelete(): FormasiJabatan {
    return new FormasiJabatan({
      ...this.props,
      deletedAt: new Date(),
      updatedAt: new Date(),
    });
  }

  toJSON(): FormasiJabatanProps {
    return { ...this.props };
  }
}
