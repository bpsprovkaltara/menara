import type {
  StatusUsulan,
  StatusDokumen,
  StatusUjiKompetensi,
} from "@/generated/prisma/client";

export interface UsulanKenaikanPangkatProps {
  id: string;
  pegawaiId: string;
  periodeId: string | null;
  golonganAwalId: string | null;
  golonganTujuanId: string | null;
  akSaatUsul: number;
  statusAk: boolean;
  statusDokumen: StatusDokumen;
  statusUjiKompetensi: StatusUjiKompetensi;
  statusUsulan: StatusUsulan;
  catatanVerifikator: string | null;
  createdBy: string | null;
  updatedBy: string | null;
  createdAt: Date;
  updatedAt: Date;
  // Denormalized display fields (populated by repo queries with includes)
  golonganAwalKode?: string | null;
  golonganTujuanKode?: string | null;
  periodeNama?: string | null;
  pegawaiNama?: string | null;
  pegawaiNip?: string | null;
}

export class UsulanKenaikanPangkat {
  private constructor(private readonly props: UsulanKenaikanPangkatProps) {}

  static reconstitute(props: UsulanKenaikanPangkatProps): UsulanKenaikanPangkat {
    return new UsulanKenaikanPangkat(props);
  }

  get id(): string { return this.props.id; }
  get pegawaiId(): string { return this.props.pegawaiId; }
  get periodeId(): string | null { return this.props.periodeId; }
  get golonganAwalId(): string | null { return this.props.golonganAwalId; }
  get golonganTujuanId(): string | null { return this.props.golonganTujuanId; }
  get akSaatUsul(): number { return this.props.akSaatUsul; }
  get statusAk(): boolean { return this.props.statusAk; }
  get statusDokumen(): StatusDokumen { return this.props.statusDokumen; }
  get statusUjiKompetensi(): StatusUjiKompetensi { return this.props.statusUjiKompetensi; }
  get statusUsulan(): StatusUsulan { return this.props.statusUsulan; }
  get catatanVerifikator(): string | null { return this.props.catatanVerifikator; }
  get createdBy(): string | null { return this.props.createdBy; }
  get updatedBy(): string | null { return this.props.updatedBy; }
  get createdAt(): Date { return this.props.createdAt; }
  get updatedAt(): Date { return this.props.updatedAt; }

  toJSON(): UsulanKenaikanPangkatProps {
    return { ...this.props };
  }
}

export type { StatusUsulan, StatusDokumen, StatusUjiKompetensi };
