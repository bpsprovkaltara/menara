import type { JenisSatker } from "../src/generated/prisma/enums";

export type TimOrganikSeedRow = {
  kodeEksternal: string;
  nama: string;
  fungsiTim: string;
  berlakuPadaJenisSatker: JenisSatker[];
  jabatanKetua: string;
};

type FungsiTimRef = { id: string; kode: string };
type JabatanRef = { id: string; nama: string };

export type TimOrganikMappedRow = {
  kodeEksternal: string;
  nama: string;
  fungsiTimId: string;
  berlakuPadaJenisSatker: JenisSatker[];
  jabatanKetuaId: string;
};

export type TimSdmSeedRow = {
  kodeEksternal: string;
  nama: string;
  fungsiTim: string;
  berlakuPadaJenisSatker: JenisSatker[];
};

export type TimSdmMappedRow = {
  kodeEksternal: string;
  nama: string;
  fungsiTimId: string;
  berlakuPadaJenisSatker: JenisSatker[];
  jabatanKetuaId: null;
};

type TimOrganikIdentity = { id: string };
type JabatanPenugasanRef = { id: string; kode: string };

export function petakanSlotTimOrganik(
  timOrganik: readonly TimOrganikIdentity[],
  jabatanPenugasan: readonly JabatanPenugasanRef[],
): Array<{ timKerjaId: string; jabatanPenugasanId: string }> {
  const slotIdByKode = new Map(
    jabatanPenugasan.map((row) => [row.kode, row.id]),
  );
  const slotWajib = ["KETUA", "ANGGOTA"] as const;

  for (const kode of slotWajib) {
    if (!slotIdByKode.has(kode)) {
      throw new Error(`Jabatan penugasan aktif "${kode}" tidak ditemukan.`);
    }
  }

  return timOrganik.flatMap((tim) =>
    slotWajib.map((kode) => ({
      timKerjaId: tim.id,
      jabatanPenugasanId: slotIdByKode.get(kode)!,
    })),
  );
}

export function putuskanUpsertTimOrganik(input: {
  seedId: string;
  activeRow: TimOrganikIdentity | null;
  deterministicRow: TimOrganikIdentity | null;
}): { action: "update" | "create"; id: string } {
  const target = input.activeRow ?? input.deterministicRow;
  return target
    ? { action: "update", id: target.id }
    : { action: "create", id: input.seedId };
}

export function rencanakanSeedTimSdm(input: {
  seedId: string;
  row: TimSdmSeedRow;
  fungsiTim: readonly FungsiTimRef[];
  activeRow: TimOrganikIdentity | null;
  deterministicRow: TimOrganikIdentity | null;
  timOrganik: readonly TimOrganikIdentity[];
}): {
  data: TimSdmMappedRow;
  upsert: { action: "update" | "create"; id: string };
  timUntukSlot: TimOrganikIdentity[];
} {
  const fungsiTimId = input.fungsiTim.find(
    (fungsi) => fungsi.kode === input.row.fungsiTim,
  )?.id;
  if (!fungsiTimId) {
    throw new Error(`Fungsi tim "${input.row.fungsiTim}" tidak ditemukan.`);
  }

  const upsert = putuskanUpsertTimOrganik({
    seedId: input.seedId,
    activeRow: input.activeRow,
    deterministicRow: input.deterministicRow,
  });

  return {
    data: {
      kodeEksternal: input.row.kodeEksternal,
      nama: input.row.nama,
      fungsiTimId,
      berlakuPadaJenisSatker: [...input.row.berlakuPadaJenisSatker],
      jabatanKetuaId: null,
    },
    upsert,
    timUntukSlot: [...input.timOrganik, { id: upsert.id }],
  };
}

export function petakanTimOrganik(
  rows: readonly TimOrganikSeedRow[],
  fungsiTim: readonly FungsiTimRef[],
  jabatan: readonly JabatanRef[],
): TimOrganikMappedRow[] {
  const fungsiIdByKode = new Map(fungsiTim.map((row) => [row.kode, row.id]));
  const jabatanIdByNama = new Map(jabatan.map((row) => [row.nama, row.id]));

  return rows.map((row) => {
    const fungsiTimId = fungsiIdByKode.get(row.fungsiTim);
    if (!fungsiTimId) {
      throw new Error(`Fungsi tim "${row.fungsiTim}" tidak ditemukan.`);
    }

    const jabatanKetuaId = jabatanIdByNama.get(row.jabatanKetua);
    if (!jabatanKetuaId) {
      throw new Error(
        `Jabatan ketua kanonis "${row.jabatanKetua}" tidak ditemukan.`,
      );
    }

    return {
      kodeEksternal: row.kodeEksternal,
      nama: row.nama,
      fungsiTimId,
      berlakuPadaJenisSatker: [...row.berlakuPadaJenisSatker],
      jabatanKetuaId,
    };
  });
}
