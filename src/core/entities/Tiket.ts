import type {
  KategoriTiket,
  StatusTiket,
  JenisPengajuanKepegawaian,
} from "@/generated/prisma/enums";

export interface TiketProps {
  id: string;
  kode: string;
  pembuatId: string;
  pembuatNama: string;
  kategori: KategoriTiket;
  jenisPengajuan: JenisPengajuanKepegawaian | null;
  judul: string;
  deskripsi: string;
  status: StatusTiket;
  ditanganiOlehId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export class Tiket {
  private constructor(private readonly props: TiketProps) {}

  static reconstitute(props: TiketProps): Tiket {
    return new Tiket(props);
  }

  static create(
    props: Omit<
      TiketProps,
      "id" | "kode" | "status" | "ditanganiOlehId" | "createdAt" | "updatedAt"
    > & { id: string; kode: string }
  ): Tiket {
    const now = new Date();
    return new Tiket({
      ...props,
      status: "MENUNGGU" as StatusTiket,
      ditanganiOlehId: null,
      createdAt: now,
      updatedAt: now,
    });
  }

  get id(): string {
    return this.props.id;
  }
  get kode(): string {
    return this.props.kode;
  }
  get pembuatId(): string {
    return this.props.pembuatId;
  }
  get pembuatNama(): string {
    return this.props.pembuatNama;
  }
  get kategori(): KategoriTiket {
    return this.props.kategori;
  }
  get jenisPengajuan(): JenisPengajuanKepegawaian | null {
    return this.props.jenisPengajuan;
  }
  get judul(): string {
    return this.props.judul;
  }
  get deskripsi(): string {
    return this.props.deskripsi;
  }
  get status(): StatusTiket {
    return this.props.status;
  }
  get ditanganiOlehId(): string | null {
    return this.props.ditanganiOlehId;
  }
  get createdAt(): Date {
    return this.props.createdAt;
  }
  get updatedAt(): Date {
    return this.props.updatedAt;
  }

  // Hanya kategori SAPA_SDM yang butuh pembatasan pembaca khusus.
  get butuhAksesTerbatas(): boolean {
    return this.props.kategori === "SAPA_SDM";
  }

  toJSON(): TiketProps {
    return { ...this.props };
  }
}
