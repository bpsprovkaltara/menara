import {
  JenisJabatan,
  JenisKelamin,
  OrganizationRole,
  StatusKepegawaian,
  StatusPegawai,
} from "@/generated/prisma/client";

export interface PegawaiProps {
  id: string;
  /** Tautan ke akun Kinara — opsional; pegawai bersumber dari SIMPEG/spreadsheet. */
  kinaraUserId: string | null;
  unitKerjaId: string;
  atasanId: string | null;
  nip: string;
  nipBps: string | null;
  namaLengkap: string;
  email: string;
  nomorHp: string | null;
  username: string | null;
  jabatan: string;
  jabatanPenugasan: string | null;
  jenisJabatan: JenisJabatan;
  jenjangJabatanId: string | null;
  golongan: string;
  golonganId: string | null;
  eselon: string | null;
  role: OrganizationRole;
  status: StatusPegawai;
  statusKepegawaian: StatusKepegawaian | null;
  tempatLahir: string | null;
  tanggalLahir: Date | null;
  jenisKelamin: JenisKelamin | null;
  agama: string | null;
  alamatAsal: string | null;
  pendidikanTerakhir: string | null;
  tglIjazah: Date | null;
  tmtCpns: Date | null;
  tmtGolongan: Date | null;
  tmtJabatan: Date | null;
  tanggalMasuk: Date;
  foto: string | null;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}

/** Field yang boleh diubah lewat `update()`. */
type PegawaiEditableFields = Pick<
  PegawaiProps,
  | "kinaraUserId"
  | "unitKerjaId"
  | "atasanId"
  | "nipBps"
  | "namaLengkap"
  | "email"
  | "nomorHp"
  | "username"
  | "jabatan"
  | "jabatanPenugasan"
  | "jenisJabatan"
  | "jenjangJabatanId"
  | "golongan"
  | "golonganId"
  | "eselon"
  | "role"
  | "status"
  | "statusKepegawaian"
  | "tempatLahir"
  | "tanggalLahir"
  | "jenisKelamin"
  | "agama"
  | "alamatAsal"
  | "pendidikanTerakhir"
  | "tglIjazah"
  | "tmtCpns"
  | "tmtGolongan"
  | "tmtJabatan"
  | "tanggalMasuk"
  | "foto"
>;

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
  get kinaraUserId(): string | null {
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
  get username(): string | null {
    return this.props.username;
  }
  get jabatan(): string {
    return this.props.jabatan;
  }
  get jabatanPenugasan(): string | null {
    return this.props.jabatanPenugasan;
  }
  get jenisJabatan(): JenisJabatan {
    return this.props.jenisJabatan;
  }
  get jenjangJabatanId(): string | null {
    return this.props.jenjangJabatanId;
  }
  get golongan(): string {
    return this.props.golongan;
  }
  get golonganId(): string | null {
    return this.props.golonganId;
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
  get statusKepegawaian(): StatusKepegawaian | null {
    return this.props.statusKepegawaian;
  }
  get tempatLahir(): string | null {
    return this.props.tempatLahir;
  }
  get tanggalLahir(): Date | null {
    return this.props.tanggalLahir;
  }
  get jenisKelamin(): JenisKelamin | null {
    return this.props.jenisKelamin;
  }
  get agama(): string | null {
    return this.props.agama;
  }
  get alamatAsal(): string | null {
    return this.props.alamatAsal;
  }
  get pendidikanTerakhir(): string | null {
    return this.props.pendidikanTerakhir;
  }
  get tglIjazah(): Date | null {
    return this.props.tglIjazah;
  }
  get tmtCpns(): Date | null {
    return this.props.tmtCpns;
  }
  get tmtGolongan(): Date | null {
    return this.props.tmtGolongan;
  }
  get tmtJabatan(): Date | null {
    return this.props.tmtJabatan;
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

  update(data: Partial<PegawaiEditableFields>): Pegawai {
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
