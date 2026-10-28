/**
 * Impor roster pegawai BPS Kaltara dari fixture JSON ke tabel `pegawai`.
 *
 * Skrip migrasi data satu kali (Fase 1). Idempoten — upsert berdasarkan NIP.
 * Jalankan SETELAH `npm run db:seed` (butuh satker & data referensi).
 *
 *   npm run db:import
 */
import "dotenv/config";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import {
  PrismaClient,
  ChangeAction,
  JenisGolongan,
  JenisKelamin,
  OrganizationRole,
  StatusKepegawaian,
  StatusPegawai,
} from "../src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import {
  deriveJenisJabatan,
  deriveJenjang,
  kandidatNamaJabatan,
  normalisasiAlias,
} from "../src/shared/utils/jabatan";
import { recordPegawaiChange } from "../src/core/services/pegawai-change-log";
import { seedDataPath } from "./seed-data-path";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! });
const prisma = new PrismaClient({ adapter });

type RosterRow = {
  nipBps: string | null;
  nip: string;
  nama: string | null;
  kodeOrg: string | null;
  jabatan: string | null;
  jabatanPenugasan: string | null;
  wilayah: string | null;
  tmtJabatan: string | null;
  golongan: string | null;
  tmtGolongan: string | null;
  status: string | null;
  pendidikan: string | null;
  tglIjazah: string | null;
  tmtCpns: string | null;
  tempatLahir: string | null;
  tanggalLahir: string | null;
  jenisKelamin: string | null;
  agama: string | null;
  username: string | null;
};

/** Pemetaan teks wilayah pada roster → kode satker BPS. */
const WILAYAH_KE_KODEBPS: Record<string, string> = {
  "Prov. Kalimantan Utara": "6500",
  "Kab. Malinau": "6501",
  "Kab. Bulungan": "6502",
  "Kab. Tana Tidung": "6503",
  "Kab. Nunukan": "6504",
  "Kota Tarakan": "6571",
};

/** Kata kunci jenjang — urut dari yang paling spesifik. */

function deriveStatusKepegawaian(s: string | null): StatusKepegawaian {
  const u = (s ?? "").toUpperCase();
  if (u.includes("CPNS")) return StatusKepegawaian.CPNS;
  if (u.includes("PPPK")) return StatusKepegawaian.PPPK;
  if (u.includes("TB")) return StatusKepegawaian.PNS_TB;
  return StatusKepegawaian.PNS;
}

function toDate(s: string | null): Date | null {
  return s ? new Date(s) : null;
}

async function main() {
  console.log("Impor roster pegawai BPS Kaltara...");

  // Resolusi FK dari data yang sudah di-seed
  const unitByKode = new Map<string, string>();
  for (const uk of await prisma.unitKerja.findMany({
    where: { kodeBps: { not: null }, deletedAt: null },
  })) {
    if (uk.kodeBps) unitByKode.set(uk.kodeBps, uk.id);
  }
  if (unitByKode.size === 0) {
    throw new Error("Satker belum tersedia. Jalankan `npm run db:seed` lebih dulu.");
  }

  // Bagian 1 menjaga perilaku lama: roster impor Fase 1 belum menautkan
  // PPPK ke golongan. Pembukaannya terjadi di Bagian 3, saat referensi
  // golongan pegawai menjadi wajib untuk PPPK juga.
  const golByKode = new Map<string, string>();
  for (const g of await prisma.golongan.findMany({ where: { jenis: JenisGolongan.PNS } }))
    golByKode.set(g.kode, g.id);

  const jenjangByNama = new Map<string, string>();
  for (const j of await prisma.jenjangJabatan.findMany())
    jenjangByNama.set(j.nama, j.id);

  // Katalog jabatan: teks bebas dari roster diresolusikan ke referensi lewat
  // nama kanonis atau alias. Yang tidak ketemu dibiarkan null dan dilaporkan
  // di akhir — jangan menebak, dan jangan membuat baris katalog baru dari
  // teks sumber.
  const jabatanByNama = new Map<string, string>();
  for (const j of await prisma.jabatan.findMany({ select: { id: true, nama: true } }))
    jabatanByNama.set(j.nama, j.id);
  const aliasKeId = new Map<string, string>();
  for (const a of await prisma.jabatanAlias.findMany({
    select: { alias: true, jabatanId: true },
  }))
    aliasKeId.set(a.alias, a.jabatanId);
  const resolveJabatanId = (teks: string): string | null => {
    const kanonis = kandidatNamaJabatan(teks);
    if (kanonis && jabatanByNama.has(kanonis)) {
      return jabatanByNama.get(kanonis) ?? null;
    }
    return aliasKeId.get(normalisasiAlias(teks)) ?? null;
  };
  const tanpaKatalog = new Map<string, number>();

  const rosterFile = seedDataPath("pegawai.json");
  // Roster sintetis ("Uji …") tidak boleh masuk database produksi.
  if (process.env.NODE_ENV === "production" && !rosterFile.isPrivate) {
    throw new Error(
      "Roster asli tidak ditemukan di prisma/seed-data/private/pegawai.json; impor produksi dibatalkan."
    );
  }
  console.log(`Roster: ${rosterFile.isPrivate ? "private (asli)" : "sintetis"}`);
  const roster = JSON.parse(readFileSync(rosterFile.path, "utf-8")) as RosterRow[];
  const usedEmail = new Set<string>();
  let ok = 0;
  let skip = 0;

  for (const r of roster) {
    if (!r.nip || r.nip.length !== 18) {
      console.warn(`  ! lewati "${r.nama}" — NIP tidak valid (${r.nip})`);
      skip++;
      continue;
    }
    const kodeBps = WILAYAH_KE_KODEBPS[r.wilayah ?? ""];
    const unitKerjaId = kodeBps ? unitByKode.get(kodeBps) : undefined;
    if (!unitKerjaId) {
      console.warn(`  ! lewati ${r.nip} — wilayah tak dikenal: "${r.wilayah}"`);
      skip++;
      continue;
    }

    const jabatan = r.jabatan ?? "-";
    const jenjang = deriveJenjang(jabatan);

    let email = `${(r.username ?? r.nip).toLowerCase()}@bps.go.id`;
    if (usedEmail.has(email)) email = `${r.nip}@bps.go.id`;
    usedEmail.add(email);

    const jenisKelamin =
      r.jenisKelamin === "LK"
        ? JenisKelamin.LK
        : r.jenisKelamin === "PR"
          ? JenisKelamin.PR
          : null;

    const data = {
      unitKerjaId,
      nipBps: r.nipBps,
      namaLengkap: r.nama ?? "(Tanpa Nama)",
      email,
      username: r.username,
      jabatan,
      jabatanPenugasan: r.jabatanPenugasan,
      jabatanId: resolveJabatanId(jabatan),
      jenisJabatan: deriveJenisJabatan(jabatan),
      jenjangJabatanId: jenjang ? (jenjangByNama.get(jenjang) ?? null) : null,
      golongan: r.golongan ?? "-",
      golonganId: r.golongan ? (golByKode.get(r.golongan) ?? null) : null,
      role: jabatan.includes("Kepala")
        ? OrganizationRole.ATASAN
        : OrganizationRole.PEGAWAI,
      status: StatusPegawai.AKTIF,
      statusKepegawaian: deriveStatusKepegawaian(r.status),
      tempatLahir: r.tempatLahir,
      tanggalLahir: toDate(r.tanggalLahir),
      jenisKelamin,
      agama: r.agama,
      pendidikanTerakhir: r.pendidikan,
      tglIjazah: toDate(r.tglIjazah),
      tmtCpns: toDate(r.tmtCpns),
      tmtGolongan: toDate(r.tmtGolongan),
      tmtJabatan: toDate(r.tmtJabatan),
      tanggalMasuk:
        toDate(r.tmtCpns) ?? toDate(r.tmtGolongan) ?? new Date("2000-01-01"),
    };

    if (!data.jabatanId) {
      tanpaKatalog.set(jabatan, (tanpaKatalog.get(jabatan) ?? 0) + 1);
    }

    // Mutasi pegawai dan entri changelog wajib satu transaksi — itu pola
    // transactional outbox yang menjaga konsumen sync tidak melewatkan
    // perubahan. Skrip ini mengubah `jabatan`, `jenisJabatan`, dan
    // `jenjangJabatanId`, yang ketiganya ADA di payload sync.
    await prisma.$transaction(async (tx) => {
      const row = await tx.pegawai.upsert({
        where: { nip: r.nip, deletedAt: null },
        update: data,
        create: { id: randomUUID(), nip: r.nip, kinaraUserId: null, ...data },
      });
      await recordPegawaiChange(tx, row, ChangeAction.UPSERT, "backfill");
    });
    ok++;
  }

  console.log(`\nSelesai: ${ok} pegawai diimpor, ${skip} dilewati.`);

  if (tanpaKatalog.size > 0) {
    const total = [...tanpaKatalog.values()].reduce((a, b) => a + b, 0);
    console.log(
      `\n${total} pegawai belum tertaut katalog jabatan (jabatan_id null):`
    );
    for (const [teks, jumlah] of [...tanpaKatalog.entries()].sort(
      (a, b) => b[1] - a[1]
    )) {
      console.log(`  ${String(jumlah).padStart(3)} × ${teks}`);
    }
    console.log(
      "Selesaikan lewat /perencanaan/jabatan (tambah jabatan atau alias) " +
        "atau /perencanaan/antrean untuk yang memang bukan nama jabatan."
    );
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
