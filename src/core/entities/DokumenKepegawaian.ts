import { JenisDokumen } from "@/generated/prisma/client";

export interface DokumenKepegawaianProps {
  id: string;
  pegawaiId: string;
  uploadedById: string | null;
  jenis: JenisDokumen;
  nama: string;
  fileUrl: string;
  fileSize: number | null;
  mimeType: string | null;
  keterangan: string | null;
  uploadedAt: Date;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}

export class DokumenKepegawaian {
  private constructor(private readonly props: DokumenKepegawaianProps) {}

  static create(
    props: Omit<DokumenKepegawaianProps, "uploadedAt" | "createdAt" | "updatedAt" | "deletedAt">
  ): DokumenKepegawaian {
    const now = new Date();
    return new DokumenKepegawaian({
      ...props,
      uploadedAt: now,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    });
  }

  static reconstitute(props: DokumenKepegawaianProps): DokumenKepegawaian {
    return new DokumenKepegawaian(props);
  }

  get id(): string {
    return this.props.id;
  }

  get pegawaiId(): string {
    return this.props.pegawaiId;
  }

  get uploadedById(): string | null {
    return this.props.uploadedById;
  }

  get jenis(): JenisDokumen {
    return this.props.jenis;
  }

  get nama(): string {
    return this.props.nama;
  }

  get fileUrl(): string {
    return this.props.fileUrl;
  }

  get fileSize(): number | null {
    return this.props.fileSize;
  }

  get mimeType(): string | null {
    return this.props.mimeType;
  }

  get keterangan(): string | null {
    return this.props.keterangan;
  }

  get uploadedAt(): Date {
    return this.props.uploadedAt;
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

  update(
    data: Partial<
      Pick<DokumenKepegawaianProps, "jenis" | "nama" | "fileUrl" | "fileSize" | "mimeType" | "keterangan">
    >
  ): DokumenKepegawaian {
    return new DokumenKepegawaian({
      ...this.props,
      ...data,
      updatedAt: new Date(),
    });
  }

  softDelete(): DokumenKepegawaian {
    return new DokumenKepegawaian({
      ...this.props,
      deletedAt: new Date(),
      updatedAt: new Date(),
    });
  }

  toJSON(): DokumenKepegawaianProps {
    return { ...this.props };
  }
}
