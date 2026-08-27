import type {
  PeranTim,
  JenisKeanggotaan,
  SumberKeanggotaan,
} from "@/generated/prisma/client";
import { effectiveOnDate } from "@/core/use-cases/abk/workforce-snapshot";

export interface KeanggotaanTimProps {
  id: string;
  timKerjaId: string;
  pegawaiId: string;
  peran: PeranTim;
  jenis: JenisKeanggotaan;
  sumber: SumberKeanggotaan;
  tglMulai: Date;
  tglSelesai: Date | null;
  keterangan: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export class KeanggotaanTim {
  private constructor(private readonly props: KeanggotaanTimProps) {}

  static reconstitute(props: KeanggotaanTimProps): KeanggotaanTim {
    return new KeanggotaanTim(props);
  }

  get id(): string { return this.props.id; }
  get timKerjaId(): string { return this.props.timKerjaId; }
  get pegawaiId(): string { return this.props.pegawaiId; }
  get peran(): PeranTim { return this.props.peran; }
  get jenis(): JenisKeanggotaan { return this.props.jenis; }
  get sumber(): SumberKeanggotaan { return this.props.sumber; }
  get tglMulai(): Date { return this.props.tglMulai; }
  get tglSelesai(): Date | null { return this.props.tglSelesai; }
  get keterangan(): string | null { return this.props.keterangan; }
  get createdAt(): Date { return this.props.createdAt; }
  get updatedAt(): Date { return this.props.updatedAt; }

  get aktif(): boolean { return this.props.tglSelesai === null; }
  get utama(): boolean { return this.props.jenis === "PRIMARY"; }

  berlakuPada(tanggal: Date): boolean {
    return effectiveOnDate(
      { tglMulai: this.props.tglMulai, tglSelesai: this.props.tglSelesai },
      tanggal,
    );
  }

  toJSON(): KeanggotaanTimProps { return { ...this.props }; }
}
