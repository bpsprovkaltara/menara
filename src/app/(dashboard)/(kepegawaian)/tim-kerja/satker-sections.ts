import type { JenisSatker } from "@/generated/prisma/client";

export type UnitTimRingkas = {
  id: string;
  name: string;
  jenisSatker: JenisSatker | null;
};

export type SatkerTimRingkas = {
  id: string;
  name: string;
  jenisSatker: JenisSatker;
};

function filterScope<T extends { id: string }>(
  rows: T[],
  unitKerjaIds?: string[] | null,
): T[] {
  return Array.isArray(unitKerjaIds)
    ? rows.filter((row) => unitKerjaIds.includes(row.id))
    : rows;
}

/** Satker yang jenisnya masih di cakupan tim, lalu dibatasi scope KEPALA. */
export function satkerDalamCakupan(
  units: readonly UnitTimRingkas[],
  cakupan: readonly JenisSatker[],
  unitKerjaIds?: string[] | null,
): SatkerTimRingkas[] {
  const cakupanSet = new Set(cakupan);
  const rows = units.filter(
    (u): u is UnitTimRingkas & { jenisSatker: JenisSatker } =>
      u.jenisSatker !== null && cakupanSet.has(u.jenisSatker),
  );
  return filterScope(rows, unitKerjaIds);
}

/**
 * Satker yang masih punya keanggotaan aktif (`anggotaUnitKerjaIds`) padahal
 * jenisnya sudah di luar `berlakuPadaJenisSatker`. Tidak auto-tutup; UI
 * menampilkannya supaya Keluarkan tetap ada.
 */
export function satkerLuarCakupanDenganAnggota(
  units: readonly UnitTimRingkas[],
  cakupan: readonly JenisSatker[],
  anggotaUnitKerjaIds: readonly string[],
  unitKerjaIds?: string[] | null,
): SatkerTimRingkas[] {
  const cakupanSet = new Set(cakupan);
  const aktif = new Set(anggotaUnitKerjaIds);
  const rows = units.filter(
    (u): u is UnitTimRingkas & { jenisSatker: JenisSatker } =>
      u.jenisSatker !== null &&
      !cakupanSet.has(u.jenisSatker) &&
      aktif.has(u.id),
  );
  return filterScope(rows, unitKerjaIds);
}
