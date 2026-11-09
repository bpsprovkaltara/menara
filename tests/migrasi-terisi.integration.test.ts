/**
 * Naik dari skema rilis sebelumnya yang sudah terisi, plus restore disposable.
 * Hanya DB `*_test` di localhost. Bukan migrasi produksi.
 */
import { randomBytes, randomUUID } from "node:crypto";
import { cpSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { Client } from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import { expect, it } from "vitest";
import { PrismaClient } from "@/generated/prisma/client";
import { PrismaTiketStore } from "@/infrastructure/database/repositories/PrismaTiketStore";
import {
  migrasiPrisma,
  muatEnvTest,
  namaDatabaseUji,
  pastikanNamaDatabaseUji,
  slugWorktree,
  urlDatabase,
  urlServerUji,
} from "./helpers/database-uji";
import { safeTestDatabaseUrl } from "./helpers/menara-test-db";

const MIGRASI_TERAKHIR = "20261022090000_layanan_r2_permintaan";
const SQL_RUSAK = `-- Lolos bila tiket kosong; gagal bila baris lama membuat kolom baru tetap null.
ALTER TABLE tiket ADD COLUMN kolom_uji TEXT;
ALTER TABLE tiket ALTER COLUMN kolom_uji SET NOT NULL;
`;
const JUDUL_ASAL = "konsultasi-satker-a";
const JUDUL_SESUDAH = "sesudah-snapshot";
const JUDUL_GANDA = "judul-ganda";

const databaseUrl = safeTestDatabaseUrl();

function salinMigrasi(tujuan: string, tambahan?: { nama: string; sql: string }) {
  const sumber = path.resolve(__dirname, "../prisma/migrations");
  const folder = readdirSync(sumber)
    .filter((nama) => statSync(path.join(sumber, nama)).isDirectory())
    .sort();
  if (folder.at(-1) !== MIGRASI_TERAKHIR) {
    throw new Error(`Migrasi terakhir berubah menjadi ${folder.at(-1)}. Uji terisi harus ditinjau ulang.`);
  }
  mkdirSync(tujuan, { recursive: true });
  cpSync(path.join(sumber, "migration_lock.toml"), path.join(tujuan, "migration_lock.toml"));
  for (const nama of folder.slice(0, -1)) cpSync(path.join(sumber, nama), path.join(tujuan, nama), { recursive: true });
  if (!tambahan) return;
  const dir = path.join(tujuan, tambahan.nama);
  mkdirSync(dir);
  writeFileSync(path.join(dir, "migration.sql"), tambahan.sql);
}

it("naik R2 menjaga data terisi, menolak migrasi yang hanya lolos di DB kosong, dan memulihkan dari snapshot", async () => {
  if (!databaseUrl) throw new Error("TEST_DATABASE_URL wajib untuk uji migrasi terisi");
  muatEnvTest();
  const server = urlServerUji();
  if (!server) throw new Error("TEST_DATABASE_URL wajib menunjuk Postgres lokal");
  const runId = randomBytes(8).toString("hex");
  const slug = slugWorktree();
  const nama = (akhiran: string) => pastikanNamaDatabaseUji(namaDatabaseUji(slug, akhiran, runId).run);
  const naik = nama("_naik");
  const kosong = nama("_kosong");
  const snap = nama("_snap");
  const fault = nama("_fault");
  const milikRun = [naik, kosong, snap, fault];
  const kutip = (namaDb: string) => {
    if (!milikRun.includes(pastikanNamaDatabaseUji(namaDb))) throw new Error(`Cleanup database uji menolak ${namaDb}`);
    return `"${namaDb}"`;
  };

  const urlAdmin = new URL(server);
  if (!urlAdmin.pathname || urlAdmin.pathname === "/") urlAdmin.pathname = "/postgres";
  const admin = new Client({ connectionString: urlAdmin.toString() });
  const folderSementara = path.join(tmpdir(), `menara-migrasi-${runId}`);
  const folderSebelumnya = path.join(folderSementara, "sebelumnya");
  const folderRusak = path.join(folderSementara, "rusak");

  const pegA = randomUUID();
  const pegB = randomUUID();
  const unitA = randomUUID();
  const unitB = randomUUID();
  const tiketA = randomUUID();
  const tiketB = randomUUID();
  const tiketGandaA = randomUUID();
  const tiketGandaB = randomUUID();
  const entriA = randomUUID();
  const uji = `uji-${runId}`;

  await admin.connect();
  try {
    salinMigrasi(folderSebelumnya);
    salinMigrasi(folderRusak, { nama: "20990101000000_uji_kolom_wajib", sql: SQL_RUSAK });
    for (const namaDb of milikRun) await admin.query(`DROP DATABASE IF EXISTS ${kutip(namaDb)} WITH (FORCE)`);
    await admin.query(`CREATE DATABASE ${kutip(naik)}`);
    migrasiPrisma(urlDatabase(server, naik), folderSebelumnya);
    await admin.query(`CREATE DATABASE ${kutip(kosong)} TEMPLATE ${kutip(naik)}`);

    const prismaLama = new PrismaClient({ adapter: new PrismaPg({ connectionString: urlDatabase(server, naik) }) });
    try {
      await prismaLama.unitKerja.createMany({
        data: [
          { id: unitA, code: `${uji}-a`, name: `${uji} unit-a`, jenisSatker: "PROVINSI" },
          { id: unitB, code: `${uji}-b`, name: `${uji} unit-b`, jenisSatker: "KABUPATEN" },
        ],
      });
      await prismaLama.pegawai.createMany({
        data: [
          {
            id: pegA,
            unitKerjaId: unitA,
            nip: `${uji}-a`,
            namaLengkap: `${uji} pegawai-a`,
            email: `a.${runId}@uji.invalid`,
            jabatan: "pelaksana",
            jenisJabatan: "PELAKSANA",
            golongan: "III/a",
            tanggalMasuk: new Date(Date.UTC(2020, 0, 1)),
          },
          {
            id: pegB,
            unitKerjaId: unitB,
            nip: `${uji}-b`,
            namaLengkap: `${uji} pegawai-b`,
            email: `b.${runId}@uji.invalid`,
            jabatan: "pelaksana",
            jenisJabatan: "PELAKSANA",
            golongan: "III/a",
            tanggalMasuk: new Date(Date.UTC(2020, 0, 1)),
          },
        ],
      });
    } finally {
      await prismaLama.$disconnect();
    }

    const isi = new Client({ connectionString: urlDatabase(server, naik) });
    await isi.connect();
    try {
      const baris = [
        [tiketA, JUDUL_ASAL, pegA, unitA, "SATKER", "TERBUKA", null],
        [tiketB, "konsultasi-satker-b", pegB, unitB, "SATKER", "SELESAI", new Date()],
        [tiketGandaA, JUDUL_GANDA, pegA, unitA, "SATKER", "TERBUKA", null],
        [tiketGandaB, JUDUL_GANDA, pegB, unitB, "PROVINSI", "TERBUKA", null],
      ] as const;
      for (const [id, judul, peg, unit, jalur, status, ditutup] of baris) {
        await isi.query(
          `INSERT INTO tiket (
             id, laci, judul, pemilik_pegawai_id, dibuat_oleh_pegawai_id, satker_id, jalur,
             status, ditutup_pada, aktivitas_pemilik_terakhir, updated_at
           ) VALUES ($1, 'KONSULTASI', $2, $3, $3, $4, $5, $6, $7, now(), now())`,
          [id, judul, peg, unit, jalur, status, ditutup],
        );
      }
      await isi.query(
        `INSERT INTO tiket_entri (id, tiket_id, pengirim_pegawai_id, jenis, isi)
         VALUES ($1, $2, $3, 'PESAN', 'utas sintetis')`,
        [entriA, tiketA, pegA],
      );
      const sebelumNaik = await isi.query(
        `SELECT 1 FROM information_schema.columns
         WHERE table_schema = 'public' AND table_name = 'tiket' AND column_name = 'jenis_permintaan'`,
      );
      expect(sebelumNaik.rows).toEqual([]);
    } finally {
      await isi.end();
    }

    await admin.query(`CREATE DATABASE ${kutip(snap)} TEMPLATE ${kutip(naik)}`);
    const ubah = new Client({ connectionString: urlDatabase(server, naik) });
    await ubah.connect();
    try {
      await ubah.query("UPDATE tiket SET judul = $2 WHERE id = $1", [tiketA, JUDUL_SESUDAH]);
    } finally {
      await ubah.end();
    }

    migrasiPrisma(urlDatabase(server, naik));

    const prismaNaik = new PrismaClient({ adapter: new PrismaPg({ connectionString: urlDatabase(server, naik) }) });
    try {
      const store = new PrismaTiketStore(prismaNaik);
      const terbaca = await store.cariTiket(tiketA);
      expect(terbaca).toMatchObject({
        id: tiketA,
        laci: "KONSULTASI",
        judul: JUDUL_SESUDAH,
        status: "TERBUKA",
        satkerId: unitA,
        jenisPermintaan: null,
        kategoriPerubahanData: null,
        asalTiketId: null,
        ditutupPada: null,
      });
      const utas = await store.muatUtas(tiketA);
      expect(utas.map((entri) => entri.isi)).toEqual(["utas sintetis"]);
      const daftarA = await store.daftarTiket(
        { pegawaiId: pegA, tertutup: false, adminProvinsi: false, petugasDiSatkerId: null },
        "SAYA",
        { kelompok: "TERBUKA", skip: 0, take: 10 },
      );
      expect(daftarA.total).toBe(2);
      expect(daftarA.rows.map((baris) => baris.judul).sort()).toEqual([JUDUL_GANDA, JUDUL_SESUDAH].sort());
      expect(daftarA.rows.map((baris) => baris.satkerNama).sort()).toEqual([`${uji} unit-a`, `${uji} unit-a`]);
      const daftarB = await store.daftarTiket(
        { pegawaiId: pegB, tertutup: false, adminProvinsi: false, petugasDiSatkerId: null },
        "SAYA",
        { kelompok: "TERBUKA", skip: 0, take: 10 },
      );
      expect(daftarB.rows.map((baris) => baris.judul)).toEqual([JUDUL_GANDA]);
      expect(daftarB.rows[0]?.satkerNama).toBe(`${uji} unit-b`);
    } finally {
      await prismaNaik.$disconnect();
    }

    const cekNaik = new Client({ connectionString: urlDatabase(server, naik) });
    await cekNaik.connect();
    try {
      const tetapNull = await cekNaik.query(
        "SELECT count(*)::int AS n FROM tiket WHERE jenis_permintaan IS NULL AND kategori_perubahan_data IS NULL AND asal_tiket_id IS NULL",
      );
      expect(Number(tetapNull.rows[0]?.n)).toBe(4);
      const ganda = await cekNaik.query("SELECT count(*)::int AS n FROM tiket WHERE judul = $1", [JUDUL_GANDA]);
      expect(Number(ganda.rows[0]?.n)).toBe(2);
      const cek = await cekNaik.query(
        `SELECT conname FROM pg_constraint
         WHERE conname IN (
           'tiket_jenis_sesuai_laci', 'tiket_kategori_sesuai_jenis', 'tiket_status_sesuai_laci',
           'tiket_diteruskan_hanya_perubahan_data', 'tiket_asal_hanya_permintaan'
         )`,
      );
      expect(cek.rows).toHaveLength(5);
      await expect(
        cekNaik.query(
          `INSERT INTO tiket (
             id, laci, judul, pemilik_pegawai_id, dibuat_oleh_pegawai_id, satker_id, jalur,
             status, jenis_permintaan, aktivitas_pemilik_terakhir, updated_at
           ) VALUES ($1, 'KONSULTASI', 'melanggar', $2, $2, $3, 'SATKER', 'TERBUKA', 'PERUBAHAN_DATA', now(), now())`,
          [randomUUID(), pegA, unitA],
        ),
      ).rejects.toThrow(/tiket_jenis_sesuai_laci/);
    } finally {
      await cekNaik.end();
    }

    migrasiPrisma(urlDatabase(server, kosong), folderRusak);
    const kosongCek = new Client({ connectionString: urlDatabase(server, kosong) });
    await kosongCek.connect();
    try {
      const kolom = await kosongCek.query(
        `SELECT is_nullable FROM information_schema.columns
         WHERE table_schema = 'public' AND table_name = 'tiket' AND column_name = 'kolom_uji'`,
      );
      expect(kolom.rows).toEqual([{ is_nullable: "NO" }]);
    } finally {
      await kosongCek.end();
    }

    await admin.query(`CREATE DATABASE ${kutip(fault)} TEMPLATE ${kutip(snap)}`);
    expect(() => migrasiPrisma(urlDatabase(server, fault), folderRusak)).toThrow(/contains null values/);
    const faultCek = new Client({ connectionString: urlDatabase(server, fault) });
    await faultCek.connect();
    try {
      const jumlah = await faultCek.query("SELECT count(*)::int AS n FROM tiket");
      expect(Number(jumlah.rows[0]?.n)).toBe(4);
    } finally {
      await faultCek.end();
    }

    await admin.query(`DROP DATABASE ${kutip(naik)} WITH (FORCE)`);
    await admin.query(`CREATE DATABASE ${kutip(naik)} TEMPLATE ${kutip(snap)}`);
    const pulih = new Client({ connectionString: urlDatabase(server, naik) });
    await pulih.connect();
    try {
      // Tulisan sesudah snapshot tidak kembali. Menjatuhkan kolom baru bukan pemulihan.
      const kolomBaru = await pulih.query(
        `SELECT 1 FROM information_schema.columns
         WHERE table_schema = 'public' AND table_name = 'tiket' AND column_name = 'jenis_permintaan'`,
      );
      expect(kolomBaru.rows).toEqual([]);
      const judul = await pulih.query("SELECT judul FROM tiket WHERE id = $1", [tiketA]);
      expect(judul.rows).toEqual([{ judul: JUDUL_ASAL }]);
      const ganda = await pulih.query("SELECT count(*)::int AS n FROM tiket WHERE judul = $1", [JUDUL_GANDA]);
      expect(Number(ganda.rows[0]?.n)).toBe(2);
      const utas = await pulih.query("SELECT isi FROM tiket_entri WHERE id = $1", [entriA]);
      expect(utas.rows).toEqual([{ isi: "utas sintetis" }]);
    } finally {
      await pulih.end();
    }
  } finally {
    try {
      for (const namaDb of milikRun) await admin.query(`DROP DATABASE IF EXISTS ${kutip(namaDb)} WITH (FORCE)`);
    } finally {
      await admin.end();
      rmSync(folderSementara, { recursive: true, force: true });
    }
  }
}, 240_000);
