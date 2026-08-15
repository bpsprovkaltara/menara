/** Serializable option lists passed from server pages. */
export type PegawaiFormOptions = {
  unitKerja: { id: string; nama: string }[];
  jenjang: { id: string; nama: string }[];
  golongan: { id: string; kode: string }[];
  atasan: { id: string; nama: string }[];
};

export type PegawaiFormValues = {
  namaLengkap: string;
  nip: string;
  nipBps: string;
  email: string;
  nomorHp: string;
  username: string;
  jenisKelamin: string;
  tempatLahir: string;
  tanggalLahir: string;
  agama: string;
  alamatAsal: string;
  unitKerjaId: string;
  atasanId: string;
  jabatan: string;
  jabatanPenugasan: string;
  jenisJabatan: string;
  jenjangJabatanId: string;
  golongan: string;
  golonganId: string;
  eselon: string;
  statusKepegawaian: string;
  status: string;
  pendidikanTerakhir: string;
  tglIjazah: string;
  tmtCpns: string;
  tmtGolongan: string;
  tmtJabatan: string;
  tanggalMasuk: string;
};

export const EMPTY: PegawaiFormValues = {
  namaLengkap: "",
  nip: "",
  nipBps: "",
  email: "",
  nomorHp: "",
  username: "",
  jenisKelamin: "",
  tempatLahir: "",
  tanggalLahir: "",
  agama: "",
  alamatAsal: "",
  unitKerjaId: "",
  atasanId: "",
  jabatan: "",
  jabatanPenugasan: "",
  jenisJabatan: "",
  jenjangJabatanId: "",
  golongan: "",
  golonganId: "",
  eselon: "",
  statusKepegawaian: "",
  status: "AKTIF",
  pendidikanTerakhir: "",
  tglIjazah: "",
  tmtCpns: "",
  tmtGolongan: "",
  tmtJabatan: "",
  tanggalMasuk: "",
};

export const EDIT_STEPS = [
  {
    id: "identitas",
    label: "Identitas",
    description: "Data pribadi dan kontak",
  },
  {
    id: "penempatan",
    label: "Penempatan & Jabatan",
    description: "Unit kerja, jabatan, golongan",
  },
  {
    id: "status",
    label: "Status & Masa Kerja",
    description: "Status kepegawaian dan TMT",
  },
  {
    id: "pendidikan",
    label: "Pendidikan",
    description: "Pendidikan terakhir",
  },
] as const;

export const STEP_FIELDS: Record<
  (typeof EDIT_STEPS)[number]["id"],
  (keyof PegawaiFormValues)[]
> = {
  identitas: [
    "namaLengkap",
    "email",
    "nomorHp",
    "username",
    "jenisKelamin",
    "tempatLahir",
    "tanggalLahir",
    "agama",
    "alamatAsal",
  ],
  penempatan: [
    "unitKerjaId",
    "atasanId",
    "jabatan",
    "jabatanPenugasan",
    "jenisJabatan",
    "jenjangJabatanId",
    "golongan",
    "golonganId",
    "eselon",
  ],
  status: [
    "statusKepegawaian",
    "status",
    "tanggalMasuk",
    "tmtCpns",
    "tmtGolongan",
    "tmtJabatan",
  ],
  pendidikan: ["pendidikanTerakhir", "tglIjazah"],
};

export const toDateValue = (v: unknown): string =>
  v instanceof Date
    ? v.toISOString().slice(0, 10)
    : typeof v === "string" && v.length >= 10
      ? v.slice(0, 10)
      : "";

const optionalText = (value: string): string | null =>
  value.trim() ? value.trim() : null;

function resolveGolonganId(
  values: PegawaiFormValues,
  options?: PegawaiFormOptions
): string | null {
  if (!values.golongan.trim()) return null;
  if (values.golonganId.trim()) return values.golonganId.trim();
  return options?.golongan.find((g) => g.kode === values.golongan)?.id ?? null;
}

export function mapApiToFormValues(
  d: Record<string, unknown>
): PegawaiFormValues {
  return {
    namaLengkap: String(d.namaLengkap ?? ""),
    nip: String(d.nip ?? ""),
    nipBps: d.nipBps ? String(d.nipBps) : "",
    email: String(d.email ?? ""),
    nomorHp: d.nomorHp ? String(d.nomorHp) : "",
    username: d.username ? String(d.username) : "",
    jenisKelamin: d.jenisKelamin ? String(d.jenisKelamin) : "",
    tempatLahir: d.tempatLahir ? String(d.tempatLahir) : "",
    tanggalLahir: toDateValue(d.tanggalLahir),
    agama: d.agama ? String(d.agama) : "",
    alamatAsal: d.alamatAsal ? String(d.alamatAsal) : "",
    unitKerjaId: String(d.unitKerjaId ?? ""),
    atasanId: d.atasanId ? String(d.atasanId) : "",
    jabatan: String(d.jabatan ?? ""),
    jabatanPenugasan: d.jabatanPenugasan
      ? String(d.jabatanPenugasan)
      : "",
    jenisJabatan: String(d.jenisJabatan ?? ""),
    jenjangJabatanId: d.jenjangJabatanId ? String(d.jenjangJabatanId) : "",
    golongan: String(d.golongan ?? ""),
    golonganId: d.golonganId ? String(d.golonganId) : "",
    eselon: d.eselon ? String(d.eselon) : "",
    statusKepegawaian: d.statusKepegawaian ? String(d.statusKepegawaian) : "",
    status: String(d.status ?? "AKTIF"),
    pendidikanTerakhir: d.pendidikanTerakhir
      ? String(d.pendidikanTerakhir)
      : "",
    tglIjazah: toDateValue(d.tglIjazah),
    tmtCpns: toDateValue(d.tmtCpns),
    tmtGolongan: toDateValue(d.tmtGolongan),
    tmtJabatan: toDateValue(d.tmtJabatan),
    tanggalMasuk: toDateValue(d.tanggalMasuk),
  };
}

export function buildPayload(
  v: PegawaiFormValues,
  isEdit: boolean,
  options?: PegawaiFormOptions
) {
  const base = {
    namaLengkap: v.namaLengkap,
    nipBps: optionalText(v.nipBps),
    email: v.email,
    nomorHp: optionalText(v.nomorHp),
    username: optionalText(v.username),
    jenisKelamin: v.jenisKelamin || null,
    tempatLahir: optionalText(v.tempatLahir),
    tanggalLahir: optionalText(v.tanggalLahir),
    agama: optionalText(v.agama),
    alamatAsal: optionalText(v.alamatAsal),
    unitKerjaId: v.unitKerjaId,
    atasanId: v.atasanId || null,
    jabatan: v.jabatan,
    jabatanPenugasan: optionalText(v.jabatanPenugasan),
    jenisJabatan: v.jenisJabatan,
    jenjangJabatanId: v.jenjangJabatanId || null,
    golongan: v.golongan,
    golonganId: resolveGolonganId(v, options),
    eselon: optionalText(v.eselon),
    statusKepegawaian: v.statusKepegawaian || null,
    status: v.status || undefined,
    pendidikanTerakhir: optionalText(v.pendidikanTerakhir),
    tglIjazah: optionalText(v.tglIjazah),
    tmtCpns: optionalText(v.tmtCpns),
    tmtGolongan: optionalText(v.tmtGolongan),
    tmtJabatan: optionalText(v.tmtJabatan),
    tanggalMasuk: v.tanggalMasuk,
  };
  // nip is immutable - only sent on create (updatePegawaiSchema omits it).
  return isEdit ? base : { ...base, nip: v.nip };
}
