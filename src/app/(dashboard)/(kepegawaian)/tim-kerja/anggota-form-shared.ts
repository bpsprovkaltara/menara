export type PeranDrawer = "KETUA" | "ANGGOTA";

export function pegawaiOptionLabel(
  nama: string,
  unitKerjaId: string,
  timUnitKerjaId: string,
): string {
  return unitKerjaId !== timUnitKerjaId ? `${nama} (satker lain)` : nama;
}

export function resolvePegawaiIds(
  peran: PeranDrawer | "",
  pegawaiId: string,
  pegawaiIds: string[],
): string[] {
  if (peran === "KETUA") return pegawaiId ? [pegawaiId] : [];
  if (peran === "ANGGOTA") {
    return [...new Set(pegawaiIds.filter(Boolean))];
  }
  return [];
}

export function buildAnggotaBody(input: {
  pegawaiId: string;
  peran: PeranDrawer;
  tanggalEfektif: string;
  keterangan: string;
}) {
  const body: {
    pegawaiId: string;
    peran: PeranDrawer;
    jenis: "PRIMARY";
    tanggalEfektif: string;
    keterangan?: string;
  } = {
    pegawaiId: input.pegawaiId,
    peran: input.peran,
    jenis: "PRIMARY",
    tanggalEfektif: input.tanggalEfektif,
  };
  const ket = input.keterangan.trim();
  if (ket) body.keterangan = ket;
  return body;
}

export type BulkItemResult = {
  pegawaiId: string;
  nama: string;
  ok: boolean;
  error?: string;
};

export function formatBulkSummary(results: BulkItemResult[]): {
  okCount: number;
  failCount: number;
  allOk: boolean;
  noneOk: boolean;
  message: string;
} {
  const ok = results.filter((r) => r.ok);
  const fail = results.filter((r) => !r.ok);
  const okCount = ok.length;
  const failCount = fail.length;
  const allOk = failCount === 0 && okCount > 0;
  const noneOk = okCount === 0;
  const okNames = ok.map((r) => r.nama).join(", ");
  const failParts = fail.map((r) =>
    r.error ? `${r.nama} (${r.error})` : r.nama,
  );
  let message: string;
  if (results.length === 0) {
    message = "Pilih paling tidak satu pegawai.";
  } else if (allOk) {
    message =
      okCount === 1
        ? `${ok[0].nama} ditambahkan.`
        : `${okCount} anggota ditambahkan.`;
  } else if (noneOk) {
    message = `Gagal: ${failParts.join("; ")}.`;
  } else {
    message = `Berhasil: ${okNames}. Gagal: ${failParts.join("; ")}.`;
  }
  return { okCount, failCount, allOk, noneOk, message };
}
