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
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import {
  PrismaClient,
  JenisJabatan,
  JenisKelamin,
  OrganizationRole,
  StatusKepegawaian,
  StatusPegawai,
} from "../src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! });
const prisma = new PrismaClient({ adapter });

function load<T>(name: string): T {
  return JSON.parse(
    readFileSync(join(__dirname, "seed-data", name), "utf-8")
  ) as T;
}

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
const JENJANG_KEYWORDS = [
  "Ahli Pertama",
  "Ahli Muda",
  "Ahli Madya",
  "Ahli Utama",
  "Penyelia",
  "Mahir",
  "Terampil",
  "Pemula",
];

function deriveJenjang(jabatan: string): string | null {
  for (const k of JENJANG_KEYWORDS) if (jabatan.includes(k)) return k;
  return null;
}

function deriveJenisJabatan(
  jabatan: string,
  jenjang: string | null
): JenisJabatan {
  if (jabatan.includes("Fungsional Umum")) return JenisJabatan.PELAKSANA;
  if (jenjang) return JenisJabatan.FUNGSIONAL;
  if (jabatan.includes("Kepala BPS")) return JenisJabatan.JPT;
  if (jabatan.includes("Kepala")) return JenisJabatan.ADMINISTRATOR;
  return JenisJabatan.PELAKSANA;
}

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

  const golByKode = new Map<string, string>();
  for (const g of await prisma.golongan.findMany()) golByKode.set(g.kode, g.id);

  const jenjangByNama = new Map<string, string>();
  for (const j of await prisma.jenjangJabatan.findMany())
    jenjangByNama.set(j.nama, j.id);

  const roster = load<RosterRow[]>("pegawai.json");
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
      jenisJabatan: deriveJenisJabatan(jabatan, jenjang),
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

    await prisma.pegawai.upsert({
      where: { nip: r.nip, deletedAt: null },
      update: data,
      create: { id: randomUUID(), nip: r.nip, kinaraUserId: null, ...data },
    });
    ok++;
  }

  console.log(`\nSelesai: ${ok} pegawai diimpor, ${skip} dilewati.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
