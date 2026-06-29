/** Serializable option lists passed from server pages. */
export type PegawaiFormOptions = {
  unitKerja: { id: string; nama: string }[];
  jenjang: { id: string; nama: string }[];
  golongan: { kode: string }[];
};

export type PegawaiFormValues = {
  namaLengkap: string;
  nip: string;
  email: string;
  nomorHp: string;
  jenisKelamin: string;
  unitKerjaId: string;
  jabatan: string;
  jenisJabatan: string;
  jenjangJabatanId: string;
  golongan: string;
  statusKepegawaian: string;
  status: string;
  tanggalMasuk: string;
};

export const EMPTY: PegawaiFormValues = {
  namaLengkap: "",
  nip: "",
  email: "",
  nomorHp: "",
  jenisKelamin: "",
  unitKerjaId: "",
  jabatan: "",
  jenisJabatan: "",
  jenjangJabatanId: "",
  golongan: "",
  statusKepegawaian: "",
  status: "AKTIF",
  tanggalMasuk: "",
};

export const EDIT_STEPS = [
  { id: "identitas", label: "Identitas" },
  { id: "penempatan", label: "Penempatan & Jabatan" },
  { id: "status", label: "Status & Masa Kerja" },
] as const;

export const STEP_FIELDS: Record<
  (typeof EDIT_STEPS)[number]["id"],
  (keyof PegawaiFormValues)[]
> = {
  identitas: ["namaLengkap", "email", "nomorHp", "jenisKelamin"],
  penempatan: [
    "unitKerjaId",
    "jabatan",
    "jenisJabatan",
    "jenjangJabatanId",
    "golongan",
  ],
  status: ["statusKepegawaian", "status", "tanggalMasuk"],
};

export const toDateValue = (v: unknown): string =>
  typeof v === "string" && v.length >= 10 ? v.slice(0, 10) : "";

export function mapApiToFormValues(
  d: Record<string, unknown>
): PegawaiFormValues {
  return {
    namaLengkap: String(d.namaLengkap ?? ""),
    nip: String(d.nip ?? ""),
    email: String(d.email ?? ""),
    nomorHp: d.nomorHp ? String(d.nomorHp) : "",
    jenisKelamin: d.jenisKelamin ? String(d.jenisKelamin) : "",
    unitKerjaId: String(d.unitKerjaId ?? ""),
    jabatan: String(d.jabatan ?? ""),
    jenisJabatan: String(d.jenisJabatan ?? ""),
    jenjangJabatanId: d.jenjangJabatanId ? String(d.jenjangJabatanId) : "",
    golongan: String(d.golongan ?? ""),
    statusKepegawaian: d.statusKepegawaian ? String(d.statusKepegawaian) : "",
    status: String(d.status ?? "AKTIF"),
    tanggalMasuk: toDateValue(d.tanggalMasuk),
  };
}

export function buildPayload(v: PegawaiFormValues, isEdit: boolean) {
  const base = {
    namaLengkap: v.namaLengkap,
    email: v.email,
    nomorHp: v.nomorHp || null,
    jenisKelamin: v.jenisKelamin || null,
    unitKerjaId: v.unitKerjaId,
    jabatan: v.jabatan,
    jenisJabatan: v.jenisJabatan,
    jenjangJabatanId: v.jenjangJabatanId || null,
    golongan: v.golongan,
    statusKepegawaian: v.statusKepegawaian || null,
    status: v.status || undefined,
    tanggalMasuk: v.tanggalMasuk,
  };
  // nip is immutable - only sent on create (updatePegawaiSchema omits it).
  return isEdit ? base : { ...base, nip: v.nip };
}
