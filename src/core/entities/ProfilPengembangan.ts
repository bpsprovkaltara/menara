export interface ProfilPengembanganProps {
  id: string;
  pegawaiId: string;
  /** "Bersama/1 Prov." | "Single" | "Pisah" — lihat parameter_poin (MUTASI). */
  statusPasangan: string | null;
  statusOrangTua: string | null;
  pengalamanKetuaTim: boolean;
  pengelolaAnggaran: boolean;
  /** "CC" | "CA" | null — agen perubahan (TBIB). */
  agenPerubahan: string | null;
  /** "IST" | "Nominasi" | null — hasil seleksi internal (TBIB). */
  statusIst: string | null;
  /** "TB" | "IB" | "Belum" | "Mengajukan" — status tugas/ijin belajar. */
  statusTbIb: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export class ProfilPengembangan {
  private constructor(private readonly props: ProfilPengembanganProps) {}

  static reconstitute(props: ProfilPengembanganProps): ProfilPengembangan {
    return new ProfilPengembangan(props);
  }

  get id(): string {
    return this.props.id;
  }
  get pegawaiId(): string {
    return this.props.pegawaiId;
  }
  get statusPasangan(): string | null {
    return this.props.statusPasangan;
  }
  get statusOrangTua(): string | null {
    return this.props.statusOrangTua;
  }
  get pengalamanKetuaTim(): boolean {
    return this.props.pengalamanKetuaTim;
  }
  get pengelolaAnggaran(): boolean {
    return this.props.pengelolaAnggaran;
  }
  get agenPerubahan(): string | null {
    return this.props.agenPerubahan;
  }
  get statusIst(): string | null {
    return this.props.statusIst;
  }
  get statusTbIb(): string | null {
    return this.props.statusTbIb;
  }
  get createdAt(): Date {
    return this.props.createdAt;
  }
  get updatedAt(): Date {
    return this.props.updatedAt;
  }

  toJSON(): ProfilPengembanganProps {
    return { ...this.props };
  }
}
