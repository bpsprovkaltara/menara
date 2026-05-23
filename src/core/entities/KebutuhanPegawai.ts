/**
 * Rincian kebutuhan per jenjang jabatan — value object di dalam
 * agregat `KebutuhanPegawai`, bukan entity tersendiri.
 */
export interface KebutuhanPegawaiDetailItem {
  id: string;
  jenjangJabatanId: string;
  jumlah: number;
}

export interface KebutuhanPegawaiProps {
  id: string;
  formasiJabatanId: string;
  tahun: number;
  kebutuhan: number;
  existing: number;
  detail: KebutuhanPegawaiDetailItem[];
  createdAt: Date;
  updatedAt: Date;
}

/** Bentuk `toJSON()` — menyertakan `selisih` yang dihitung. */
export type KebutuhanPegawaiJSON = KebutuhanPegawaiProps & { selisih: number };

export class KebutuhanPegawai {
  private constructor(private readonly props: KebutuhanPegawaiProps) {}

  static reconstitute(props: KebutuhanPegawaiProps): KebutuhanPegawai {
    return new KebutuhanPegawai(props);
  }

  get id(): string {
    return this.props.id;
  }
  get formasiJabatanId(): string {
    return this.props.formasiJabatanId;
  }
  get tahun(): number {
    return this.props.tahun;
  }
  get kebutuhan(): number {
    return this.props.kebutuhan;
  }
  get existing(): number {
    return this.props.existing;
  }
  get detail(): KebutuhanPegawaiDetailItem[] {
    return this.props.detail;
  }
  get createdAt(): Date {
    return this.props.createdAt;
  }
  get updatedAt(): Date {
    return this.props.updatedAt;
  }

  /**
   * Selisih = kebutuhan − existing. Tidak disimpan di DB; dihitung saat diminta
   * agar tidak ada kolom turunan yang bisa basi (lihat ADR 0004).
   * Positif = kekurangan pegawai; negatif = kelebihan.
   */
  get selisih(): number {
    return this.props.kebutuhan - this.props.existing;
  }

  toJSON(): KebutuhanPegawaiJSON {
    return { ...this.props, selisih: this.selisih };
  }
}
