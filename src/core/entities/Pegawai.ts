import { JenisJabatan, OrganizationRole, StatusPegawai } from "@/generated/prisma/client";

export interface PegawaiProps {
  id: string;
  kinaraUserId: string;
  unitKerjaId: string;
  atasanId: string | null;
  nip: string;
  nipBps: string | null;
  namaLengkap: string;
  email: string;
  nomorHp: string | null;
  jabatan: string;
  jenisJabatan: JenisJabatan;
  golongan: string;
  eselon: string | null;
  role: OrganizationRole;
  status: StatusPegawai;
  tanggalMasuk: Date;
  foto: string | null;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}

export class Pegawai {
  private constructor(private readonly props: PegawaiProps) {}

  static create(
    props: Omit<PegawaiProps, "createdAt" | "updatedAt" | "deletedAt">
  ): Pegawai {
    return new Pegawai({
      ...props,
      createdAt: new Date(),
      updatedAt: new Date(),
      deletedAt: null,
    });
  }

  static reconstitute(props: PegawaiProps): Pegawai {
    return new Pegawai(props);
  }

  get id(): string {
    return this.props.id;
  }

  get kinaraUserId(): string {
    return this.props.kinaraUserId;
  }

  get unitKerjaId(): string {
    return this.props.unitKerjaId;
  }

  get atasanId(): string | null {
    return this.props.atasanId;
  }

  get nip(): string {
    return this.props.nip;
  }

  get nipBps(): string | null {
    return this.props.nipBps;
  }

  get namaLengkap(): string {
    return this.props.namaLengkap;
  }

  get email(): string {
    return this.props.email;
  }

  get nomorHp(): string | null {
    return this.props.nomorHp;
  }

  get jabatan(): string {
    return this.props.jabatan;
  }

  get jenisJabatan(): JenisJabatan {
    return this.props.jenisJabatan;
  }

  get golongan(): string {
    return this.props.golongan;
  }

  get eselon(): string | null {
    return this.props.eselon;
  }

  get role(): OrganizationRole {
    return this.props.role;
  }

  get status(): StatusPegawai {
    return this.props.status;
  }

  get tanggalMasuk(): Date {
    return this.props.tanggalMasuk;
  }

  get foto(): string | null {
    return this.props.foto;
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
      Pick<
        PegawaiProps,
        | "unitKerjaId"
        | "atasanId"
        | "nipBps"
        | "namaLengkap"
        | "email"
        | "nomorHp"
        | "jabatan"
        | "jenisJabatan"
        | "golongan"
        | "eselon"
        | "role"
        | "status"
        | "tanggalMasuk"
        | "foto"
      >
    >
  ): Pegawai {
    return new Pegawai({
      ...this.props,
      ...data,
      updatedAt: new Date(),
    });
  }

  softDelete(): Pegawai {
    return new Pegawai({
      ...this.props,
      deletedAt: new Date(),
      updatedAt: new Date(),
    });
  }

  toJSON(): PegawaiProps {
    return { ...this.props };
  }
}
