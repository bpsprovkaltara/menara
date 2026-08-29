import { JenisJabatan } from "@/generated/prisma/client";

export interface FormasiJabatanProps {
  id: string;
  satkerId: string;
  /** Tautan ke katalog jabatan — kunci join, bukan teks yang dicocokkan. */
  jabatanId: string;
  /**
   * Proyeksi dari `Jabatan`, bukan kolom tersimpan. Dulu `nama_jabatan` adalah
   * teks bebas yang berulang di tiap satker tanpa relasi, sehingga jabatan
   * yang sama hidup sebagai N string terpisah.
   */
  namaJabatan: string;
  jenisJabatan: JenisJabatan;
  jenjangJabatanId: string | null;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}

export class FormasiJabatan {
  private constructor(private readonly props: FormasiJabatanProps) {}

  static reconstitute(props: FormasiJabatanProps): FormasiJabatan {
    return new FormasiJabatan(props);
  }

  get id(): string {
    return this.props.id;
  }
  get satkerId(): string {
    return this.props.satkerId;
  }
  get jabatanId(): string {
    return this.props.jabatanId;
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

  toJSON(): FormasiJabatanProps {
    return { ...this.props };
  }
}
