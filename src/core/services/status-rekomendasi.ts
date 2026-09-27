import { jalurKeAkar } from "@/shared/lib/pohon-satker";

/**
 * Rekomendasi Kandidat Mutasi & TB berlaku bila setiap kepala yang sedang
 * menjabat di jalur pegawai (unit pegawai → induk → … → BPS Provinsi) sudah
 * memberikannya. Kebijakan internal Menara (keputusan G9); jalur mengikuti
 * Peraturan BPS 5/2023 Pasal 8. Unit tanpa kepala dilewati.
 */
export type StatusRekomendasi =
  | { status: "BERLAKU" }
  | { status: "MENUNGGU"; menunggu: Array<{ unitId: string; kepalaId: string }> }
  | { status: "TIDAK_ADA" };

export function jalurKepalaPegawai(
  units: ReadonlyArray<{ id: string; parentId: string | null; kepalaId: string | null }>,
  pegawai: { id: string; unitKerjaId: string }
): Array<{ unitId: string; kepalaId: string }> {
  const byId = new Map(units.map((u) => [u.id, u]));
  return jalurKeAkar(units, pegawai.unitKerjaId).flatMap((unitId) => {
    const kepalaId = byId.get(unitId)?.kepalaId ?? null;
    return kepalaId !== null && kepalaId !== pegawai.id ? [{ unitId, kepalaId }] : [];
  });
}

export function statusRekomendasi(
  jalur: Array<{ unitId: string; kepalaId: string }>,
  pemberiIds: readonly string[]
): StatusRekomendasi {
  const pemberi = new Set(pemberiIds);
  const sudah = jalur.filter((j) => pemberi.has(j.kepalaId));
  if (sudah.length === 0) return { status: "TIDAK_ADA" };
  const menunggu = jalur.filter((j) => !pemberi.has(j.kepalaId));
  return menunggu.length === 0 ? { status: "BERLAKU" } : { status: "MENUNGGU", menunggu };
}
