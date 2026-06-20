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

  toJSON(): DokumenKepegawaianProps {
    return { ...this.props };
  }
}
