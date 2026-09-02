/**
 * Collapse definisi TimKerja sejenis + backfill Pegawai.jabatanPenugasan.
 * Default --dry-run (tidak menulis). --apply satu transaksi.
 * --clear-mapped hanya bersama --apply (spec §7.6).
 *
 * Pakai: pnpm tsx scripts/migrate-tim-seragam.ts [--dry-run|--apply] [--clear-mapped]
 */
import "dotenv/config";
import { randomUUID } from "node:crypto";
import {
  ChangeAction,
  PrismaClient,
  type JenisSatker,
  type Prisma,
} from "../src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { naikkanKeSatker, type UnitSatkerNode } from "../src/shared/lib/satker-tim";
import { recordPegawaiChanges } from "../src/core/services/pegawai-change-log";

const JENIS_SEMUA: JenisSatker[] = ["PROVINSI", "KABUPATEN", "KOTA"];

const KATALOG_AWAL = [
  { kode: "KETUA", nama: "Ketua", sortOrder: 10 },
  { kode: "ANGGOTA", nama: "Anggota", sortOrder: 20 },
  { kode: "GARDA", nama: "Garda", sortOrder: 30 },
  { kode: "PPK", nama: "PPK", sortOrder: 40 },
  { kode: "PENGELOLA_APLIKASI", nama: "Pengelola Aplikasi Internal", sortOrder: 50 },
  { kode: "BENDAHARA_PENGELUARAN", nama: "Bendahara Pengeluaran", sortOrder: 60 },
] as const;

const MANDAT_TEKS: Record<string, string> = {
  garda: "GARDA",
  ppk: "PPK",
  "pengelola aplikasi internal": "PENGELOLA_APLIKASI",
  "bendahara pengeluaran": "BENDAHARA_PENGELUARAN",
};

export type LaporanMigrasi = {
  collapsed: { survivorId: string; absorbedIds: string[]; kunci: string }[];
  ketuaMapped: number;
  mandatMapped: number;
  unmatched: { pegawaiId: string; teks: string; alasan: string }[];
  dryRun: boolean;
  clearedMapped: boolean;
};

export type OpsiMigrasi = {
  apply: boolean;
  clearMapped: boolean;
};

type DbClient = PrismaClient | Prisma.TransactionClient;

type TimRingkas = {
  id: string;
  fungsiTimId: string | null;
  nama: string;
  createdAt: Date;
  berlakuPadaJenisSatker: JenisSatker[];
  slotIds: Set<string>;
};

export function normalisasiNamaTim(nama: string): string {
  return nama.trim().replace(/\s+/g, " ").toLowerCase();
}

export function pecahKetuaTimTeks(teks: string): string[] | null {
  const collapsed = teks.trim().replace(/\s+/g, " ");
  const m = /^ketua tim\s+(.+)$/i.exec(collapsed);
  if (!m) return null;
  const parts = m[1]
    .split(",")
    .map((bagian) => bagian.trim())
    .filter((bagian) => bagian.length > 0);
  return parts.length > 0 ? parts : null;
}

export function mapMandatTeks(teks: string): string | null {
  return MANDAT_TEKS[normalisasiNamaTim(teks)] ?? null;
}

export function kunciCollapse(
  fungsiTimId: string | null,
  nama: string,
): string {
  return `${fungsiTimId ?? "_"}::${normalisasiNamaTim(nama)}`;
}

export function kelompokkanTimUntukCollapse(
  tims: readonly {
    id: string;
    fungsiTimId: string | null;
    nama: string;
    createdAt: Date;
  }[],
): { survivorId: string; absorbedIds: string[]; kunci: string }[] {
  const groups = new Map<string, (typeof tims)[number][]>();
  for (const tim of tims) {
    const kunci = kunciCollapse(tim.fungsiTimId, tim.nama);
    const list = groups.get(kunci) ?? [];
    list.push(tim);
    groups.set(kunci, list);
  }

  const out: { survivorId: string; absorbedIds: string[]; kunci: string }[] = [];
  for (const [kunci, members] of groups) {
    if (members.length < 2) continue;
    const sorted = [...members].sort((a, b) => {
      const delta = a.createdAt.getTime() - b.createdAt.getTime();
      if (delta !== 0) return delta;
      return a.id.localeCompare(b.id);
    });
    const survivor = sorted[0];
    if (!survivor) continue;
    out.push({
      survivorId: survivor.id,
      absorbedIds: sorted.slice(1).map((m) => m.id),
      kunci,
    });
  }
  return out.sort((a, b) => a.kunci.localeCompare(b.kunci));
}

export function skorCocokNamaTim(namaTim: string, fragmen: string): number {
  const n = normalisasiNamaTim(namaTim);
  const f = normalisasiNamaTim(fragmen);
  if (!f) return 0;
  const timF = normalisasiNamaTim(`Tim ${fragmen}`);
  if (n === timF) return 4;
  if (n === f) return 3;
  if (n.endsWith(f)) return 2;
  if (n.includes(f)) return 1;
  return 0;
}

export function pilihDefinisiTim(
  tims: readonly { id: string; nama: string }[],
  fragmen: string,
): string | null {
  let best: { id: string; skor: number } | null = null;
  for (const tim of tims) {
    const skor = skorCocokNamaTim(tim.nama, fragmen);
    if (skor <= 0) continue;
    if (!best || skor > best.skor) best = { id: tim.id, skor };
  }
  return best?.id ?? null;
}

const PEGAWAI_OUTBOX_SELECT = {
  id: true,
  nip: true,
  nipBps: true,
  namaLengkap: true,
  email: true,
  nomorHp: true,
  foto: true,
  username: true,
  unitKerjaId: true,
  atasanId: true,
  jabatan: true,
  jabatanPenugasan: true,
  jenisJabatan: true,
  jenjangJabatanId: true,
  golongan: true,
  golonganId: true,
  eselon: true,
  status: true,
  statusKepegawaian: true,
  tmtCpns: true,
  tmtGolongan: true,
  tmtJabatan: true,
  tanggalMasuk: true,
  updatedAt: true,
  deletedAt: true,
} as const;

/**
 * Null-kan kolom teks yang sudah terpetakan, lalu tulis outbox UPSERT
 * dalam transaksi yang sama (payload snapshot setelah null).
 */
export async function kosongkanTeksTerpetakan(
  tx: Prisma.TransactionClient,
  pegawaiIds: string[],
  catat: typeof recordPegawaiChanges = recordPegawaiChanges,
): Promise<void> {
  if (pegawaiIds.length === 0) return;
  await tx.pegawai.updateMany({
    where: { id: { in: pegawaiIds } },
    data: { jabatanPenugasan: null },
  });
  const berubah = await tx.pegawai.findMany({
    where: { id: { in: pegawaiIds } },
    select: PEGAWAI_OUTBOX_SELECT,
  });
  await catat(tx, berubah, ChangeAction.UPSERT, "backfill");
}

export function parseArgumen(argv: string[]): OpsiMigrasi {
  const args = argv.filter((arg) => arg !== "--");
  const known = new Set(["--apply", "--dry-run", "--clear-mapped"]);
  const unknown = args.filter((arg) => !known.has(arg));
  if (unknown.length > 0) {
    throw new Error(`Argumen tidak dikenal: ${unknown.join(", ")}`);
  }
  if (args.includes("--apply") && args.includes("--dry-run")) {
    throw new Error("Pilih salah satu --apply atau --dry-run.");
  }
  const apply = args.includes("--apply");
  const clearMapped = args.includes("--clear-mapped");
  if (clearMapped && !apply) {
    throw new Error("--clear-mapped hanya bersama --apply.");
  }
  return { apply, clearMapped };
}

function namaDefinisiDariFragmen(fragmen: string): string {
  const rapi = fragmen.trim().replace(/\s+/g, " ");
  if (normalisasiNamaTim(rapi).startsWith("tim ")) return rapi;
  return `Tim ${rapi}`;
}

async function upsertKatalog(db: DbClient): Promise<Map<string, string>> {
  const byKode = new Map<string, string>();
  for (const row of KATALOG_AWAL) {
    const existing = await db.jabatanPenugasan.findFirst({
      where: { kode: row.kode, deletedAt: null },
    });
    if (existing) {
      await db.jabatanPenugasan.update({
        where: { id: existing.id },
        data: { nama: row.nama, sortOrder: row.sortOrder },
      });
      byKode.set(row.kode, existing.id);
    } else {
      const created = await db.jabatanPenugasan.create({
        data: {
          kode: row.kode,
          nama: row.nama,
          sortOrder: row.sortOrder,
        },
      });
      byKode.set(row.kode, created.id);
    }
  }
  return byKode;
}

async function muatKatalog(db: DbClient): Promise<Map<string, string>> {
  const rows = await db.jabatanPenugasan.findMany({
    where: { deletedAt: null },
    select: { id: true, kode: true },
  });
  return new Map(rows.map((row) => [row.kode, row.id]));
}

async function muatTimAktif(db: DbClient): Promise<TimRingkas[]> {
  const rows = await db.timKerja.findMany({
    where: { deletedAt: null },
    select: {
      id: true,
      fungsiTimId: true,
      nama: true,
      createdAt: true,
      berlakuPadaJenisSatker: true,
      slot: { select: { jabatanPenugasanId: true } },
    },
    orderBy: { createdAt: "asc" },
  });
  return rows.map((row) => ({
    id: row.id,
    fungsiTimId: row.fungsiTimId,
    nama: row.nama,
    createdAt: row.createdAt,
    berlakuPadaJenisSatker: row.berlakuPadaJenisSatker,
    slotIds: new Set(row.slot.map((s) => s.jabatanPenugasanId)),
  }));
}

function gabungkanTimDiMemori(
  tims: TimRingkas[],
  collapsed: LaporanMigrasi["collapsed"],
): TimRingkas[] {
  const byId = new Map(
    tims.map((t) => [
      t.id,
      {
        ...t,
        berlakuPadaJenisSatker: [...t.berlakuPadaJenisSatker],
        slotIds: new Set(t.slotIds),
      },
    ]),
  );
  const absorbed = new Set<string>();
  for (const grup of collapsed) {
    const survivor = byId.get(grup.survivorId);
    if (!survivor) continue;
    const jenis = new Set<JenisSatker>(survivor.berlakuPadaJenisSatker);
    for (const id of grup.absorbedIds) {
      const lain = byId.get(id);
      if (!lain) continue;
      for (const j of lain.berlakuPadaJenisSatker) jenis.add(j);
      for (const slotId of lain.slotIds) survivor.slotIds.add(slotId);
      absorbed.add(id);
    }
    survivor.berlakuPadaJenisSatker =
      jenis.size > 0 ? [...jenis] : [...JENIS_SEMUA];
  }
  return [...byId.values()].filter((t) => !absorbed.has(t.id));
}

async function terapkanCollapse(
  db: DbClient,
  tims: TimRingkas[],
  collapsed: LaporanMigrasi["collapsed"],
): Promise<TimRingkas[]> {
  const byId = new Map(tims.map((t) => [t.id, t]));
  const merged = gabungkanTimDiMemori(tims, collapsed);

  for (const grup of collapsed) {
    const survivor = byId.get(grup.survivorId);
    const setelah = merged.find((t) => t.id === grup.survivorId);
    if (!survivor || !setelah) continue;

    survivor.berlakuPadaJenisSatker = setelah.berlakuPadaJenisSatker;
    survivor.slotIds = setelah.slotIds;

    await db.timKerja.update({
      where: { id: survivor.id },
      data: { berlakuPadaJenisSatker: setelah.berlakuPadaJenisSatker },
    });

    await db.timJabatanPenugasan.createMany({
      data: [...survivor.slotIds].map((jabatanPenugasanId) => ({
        timKerjaId: survivor.id,
        jabatanPenugasanId,
      })),
      skipDuplicates: true,
    });

    const aktifSurvivor = await db.keanggotaanTim.findMany({
      where: { timKerjaId: survivor.id, tglSelesai: null },
      select: { unitKerjaId: true, pegawaiId: true },
    });
    const occupied = new Set(
      aktifSurvivor.map((k) => `${k.unitKerjaId}::${k.pegawaiId}`),
    );

    const pindahan = await db.keanggotaanTim.findMany({
      where: { timKerjaId: { in: grup.absorbedIds } },
      select: {
        id: true,
        unitKerjaId: true,
        pegawaiId: true,
        tglSelesai: true,
      },
    });
    const now = new Date();
    for (const row of pindahan) {
      const kunci = `${row.unitKerjaId}::${row.pegawaiId}`;
      if (row.tglSelesai === null && occupied.has(kunci)) {
        await db.keanggotaanTim.update({
          where: { id: row.id },
          data: { tglSelesai: now },
        });
        continue;
      }
      await db.keanggotaanTim.update({
        where: { id: row.id },
        data: { timKerjaId: survivor.id },
      });
      if (row.tglSelesai === null) occupied.add(kunci);
    }

    await db.timKerja.updateMany({
      where: { id: { in: grup.absorbedIds } },
      data: { deletedAt: now },
    });
  }

  return merged;
}

async function naikkanUnitKeanggotaan(
  db: DbClient,
  units: readonly UnitSatkerNode[],
): Promise<void> {
  const rows = await db.keanggotaanTim.findMany({
    select: { id: true, timKerjaId: true, unitKerjaId: true, pegawaiId: true, tglSelesai: true },
  });
  const aktif = new Set(
    rows
      .filter((r) => r.tglSelesai === null)
      .map((r) => `${r.timKerjaId}::${r.unitKerjaId}::${r.pegawaiId}`),
  );
  const now = new Date();
  for (const row of rows) {
    const satker = naikkanKeSatker(units, row.unitKerjaId);
    if (!satker || satker.id === row.unitKerjaId) continue;
    if (row.tglSelesai === null) {
      const targetKey = `${row.timKerjaId}::${satker.id}::${row.pegawaiId}`;
      if (aktif.has(targetKey)) {
        await db.keanggotaanTim.update({
          where: { id: row.id },
          data: { tglSelesai: now },
        });
        continue;
      }
      aktif.delete(`${row.timKerjaId}::${row.unitKerjaId}::${row.pegawaiId}`);
      aktif.add(targetKey);
    }
    await db.keanggotaanTim.update({
      where: { id: row.id },
      data: { unitKerjaId: satker.id },
    });
  }
}

async function pastikanKeanggotaan(input: {
  db: DbClient;
  apply: boolean;
  timKerjaId: string;
  unitKerjaId: string;
  pegawaiId: string;
  jabatanPenugasanId: string;
}): Promise<void> {
  const existing = await input.db.keanggotaanTim.findFirst({
    where: {
      timKerjaId: input.timKerjaId,
      unitKerjaId: input.unitKerjaId,
      pegawaiId: input.pegawaiId,
      tglSelesai: null,
    },
    select: { id: true },
  });
  if (existing || !input.apply) return;
  await input.db.keanggotaanTim.create({
    data: {
      id: randomUUID(),
      timKerjaId: input.timKerjaId,
      unitKerjaId: input.unitKerjaId,
      pegawaiId: input.pegawaiId,
      jabatanPenugasanId: input.jabatanPenugasanId,
      sumber: "MANUAL",
      tglMulai: new Date(),
    },
  });
}

async function backfillTeks(input: {
  db: DbClient;
  apply: boolean;
  clearMapped: boolean;
  units: readonly UnitSatkerNode[];
  tims: TimRingkas[];
  katalog: Map<string, string>;
}): Promise<{
  ketuaMapped: number;
  mandatMapped: number;
  unmatched: LaporanMigrasi["unmatched"];
  mappedPegawaiIds: string[];
}> {
  const ketuaId = input.katalog.get("KETUA");
  const anggotaId = input.katalog.get("ANGGOTA");
  if (!ketuaId || !anggotaId) {
    throw new Error("Katalog KETUA/ANGGOTA tidak ditemukan.");
  }

  const pegawai = await input.db.pegawai.findMany({
    where: { deletedAt: null, jabatanPenugasan: { not: null } },
    select: { id: true, unitKerjaId: true, jabatanPenugasan: true },
  });

  let ketuaMapped = 0;
  let mandatMapped = 0;
  const unmatched: LaporanMigrasi["unmatched"] = [];
  const mappedPegawaiIds: string[] = [];
  const tims = input.tims;

  for (const row of pegawai) {
    const teks = row.jabatanPenugasan?.trim() ?? "";
    if (!teks) continue;

    const satker = naikkanKeSatker(input.units, row.unitKerjaId);
    if (!satker) {
      unmatched.push({
        pegawaiId: row.id,
        teks,
        alasan: "satker pegawai tidak ditemukan",
      });
      continue;
    }

    const fragmenKetua = pecahKetuaTimTeks(teks);
    if (fragmenKetua) {
      for (const fragmen of fragmenKetua) {
        let timId = pilihDefinisiTim(tims, fragmen);
        if (!timId) {
          const nama = namaDefinisiDariFragmen(fragmen);
          if (input.apply) {
            const created = await input.db.timKerja.create({
              data: {
                nama,
                fungsiTimId: null,
                berlakuPadaJenisSatker: [satker.jenisSatker],
                slot: {
                  create: [
                    { jabatanPenugasanId: ketuaId },
                    { jabatanPenugasanId: anggotaId },
                  ],
                },
              },
              select: { id: true, createdAt: true },
            });
            tims.push({
              id: created.id,
              fungsiTimId: null,
              nama,
              createdAt: created.createdAt,
              berlakuPadaJenisSatker: [satker.jenisSatker],
              slotIds: new Set([ketuaId, anggotaId]),
            });
            timId = created.id;
          } else {
            timId = `dry-run:${nama}`;
            tims.push({
              id: timId,
              fungsiTimId: null,
              nama,
              createdAt: new Date(0),
              berlakuPadaJenisSatker: [satker.jenisSatker],
              slotIds: new Set([ketuaId, anggotaId]),
            });
          }
        }
        await pastikanKeanggotaan({
          db: input.db,
          apply: input.apply,
          timKerjaId: timId,
          unitKerjaId: satker.id,
          pegawaiId: row.id,
          jabatanPenugasanId: ketuaId,
        });
        ketuaMapped += 1;
      }
      mappedPegawaiIds.push(row.id);
      continue;
    }

    const kodeMandat = mapMandatTeks(teks);
    if (kodeMandat) {
      const slotId = input.katalog.get(kodeMandat);
      if (!slotId) {
        unmatched.push({
          pegawaiId: row.id,
          teks,
          alasan: `katalog ${kodeMandat} tidak ada`,
        });
        continue;
      }
      const wadah = tims.find(
        (tim) =>
          tim.slotIds.has(slotId) &&
          tim.berlakuPadaJenisSatker.includes(satker.jenisSatker),
      );
      if (!wadah) {
        unmatched.push({
          pegawaiId: row.id,
          teks,
          alasan: `tidak ada tim wadah dengan slot ${kodeMandat}`,
        });
        continue;
      }
      await pastikanKeanggotaan({
        db: input.db,
        apply: input.apply,
        timKerjaId: wadah.id,
        unitKerjaId: satker.id,
        pegawaiId: row.id,
        jabatanPenugasanId: slotId,
      });
      mandatMapped += 1;
      mappedPegawaiIds.push(row.id);
      continue;
    }

    unmatched.push({
      pegawaiId: row.id,
      teks,
      alasan: "pola teks tidak dikenali",
    });
  }

  if (input.apply && input.clearMapped) {
    // apply hanya dari prisma.$transaction — tx yang sama dengan mutasi lain.
    await kosongkanTeksTerpetakan(
      input.db as Prisma.TransactionClient,
      mappedPegawaiIds,
    );
  }

  return { ketuaMapped, mandatMapped, unmatched, mappedPegawaiIds };
}

async function eksekusi(
  db: DbClient,
  opsi: OpsiMigrasi,
): Promise<LaporanMigrasi> {
  const katalog = opsi.apply
    ? await upsertKatalog(db)
    : await muatKatalog(db);

  const timsAwal = await muatTimAktif(db);
  const collapsed = kelompokkanTimUntukCollapse(timsAwal);
  const tims = opsi.apply
    ? await terapkanCollapse(db, timsAwal, collapsed)
    : gabungkanTimDiMemori(timsAwal, collapsed);

  const units = await db.unitKerja.findMany({
    select: { id: true, parentId: true, jenisSatker: true },
  });
  if (opsi.apply) {
    await naikkanUnitKeanggotaan(db, units);
  }

  const backfill = await backfillTeks({
    db,
    apply: opsi.apply,
    clearMapped: opsi.clearMapped,
    units,
    tims,
    katalog,
  });

  return {
    collapsed,
    ketuaMapped: backfill.ketuaMapped,
    mandatMapped: backfill.mandatMapped,
    unmatched: backfill.unmatched,
    dryRun: !opsi.apply,
    clearedMapped: opsi.apply && opsi.clearMapped,
  };
}

export async function jalankanMigrasi(
  prisma: PrismaClient,
  opsi: OpsiMigrasi,
): Promise<LaporanMigrasi> {
  if (opsi.apply) {
    return prisma.$transaction((tx) => eksekusi(tx, opsi), {
      timeout: 60_000,
    });
  }
  return eksekusi(prisma, opsi);
}

function printLaporan(laporan: LaporanMigrasi): void {
  const mode = laporan.dryRun ? "DRY-RUN" : "APPLY";
  console.log(`\nMigrasi tim seragam — ${mode}`);
  console.log(`  Collapse grup: ${laporan.collapsed.length}`);
  console.log(`  Ketua terpetakan: ${laporan.ketuaMapped}`);
  console.log(`  Mandat terpetakan: ${laporan.mandatMapped}`);
  console.log(`  Unmatched: ${laporan.unmatched.length}`);
  console.log(`  Teks dikosongkan: ${laporan.clearedMapped ? "ya" : "tidak"}`);

  for (const grup of laporan.collapsed) {
    console.log(
      `  merge ${grup.kunci}: survivor=${grup.survivorId} absorbed=${grup.absorbedIds.join(",")}`,
    );
  }
  for (const row of laporan.unmatched) {
    console.log(`  unmatched ${row.pegawaiId}: "${row.teks}" (${row.alasan})`);
  }
  if (laporan.dryRun) {
    console.log("\nTidak ada perubahan database. Gunakan --apply untuk menerapkan.");
  }
  console.log(JSON.stringify(laporan, null, 2));
}

export async function main(argv = process.argv.slice(2)): Promise<LaporanMigrasi> {
  const opsi = parseArgumen(argv);
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error("DATABASE_URL tidak diset.");
  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: databaseUrl }),
  });
  try {
    const laporan = await jalankanMigrasi(prisma, opsi);
    printLaporan(laporan);
    return laporan;
  } finally {
    await prisma.$disconnect();
  }
}

const invokedDirectly = /migrate-tim-seragam(?:\.[cm]?ts)?$/.test(
  (process.argv[1] ?? "").replaceAll("\\", "/"),
);
if (invokedDirectly) {
  main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
}
