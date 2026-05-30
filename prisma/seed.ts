import "dotenv/config";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  PrismaClient,
  AdminRole,
  JenisSatker,
  KategoriJenjang,
  ModulPoin,
} from "../src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import bcrypt from "bcryptjs";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! });
const prisma = new PrismaClient({ adapter });

/** Memuat fixture JSON dari prisma/seed-data/. */
function load<T>(name: string): T {
  return JSON.parse(
    readFileSync(join(__dirname, "seed-data", name), "utf-8")
  ) as T;
}

type SatkerRow = {
  kodeBps: string;
  kodeOrg: string;
  nama: string;
  jenisSatker: JenisSatker;
  wilayah: string;
};
type GolonganRow = {
  kode: string;
  jabatanNormal: string | null;
  batasBawah: number;
  batasAtas: number;
  nilaiDasar: number;
};
type JenjangRow = {
  nama: string;
  kategori: KategoriJenjang;
  koefisienTahunan: number;
};
type PredikatRow = { nama: string; nilaiSkp: number; pengali: number };
type AkRow = {
  kategori: string;
  jenjang: string;
  golongan: string;
  gabungan: string;
  batasBawah: number;
  batasAtas: number;
  nilaiDasar: number;
  nilaiBatasBaru: number;
};
type PoinRow = {
  modul: ModulPoin;
  kriteria: string;
  label: string | null;
  nilaiMin: number | null;
  nilaiMax: number | null;
  poin: number;
};

async function main() {
  console.log("Seeding Menara — pondasi data (Fase 1)...");

  // 1. Super Admin (akun dashboard)
  const admin = await prisma.user.upsert({
    where: { email: "admin@menara.dev" },
    update: {},
    create: {
      id: "00000000-0000-0000-0000-000000000001",
      email: "admin@menara.dev",
      password: await bcrypt.hash("Admin123!", 12),
      name: "Super Admin",
      role: AdminRole.SUPER_ADMIN,
      isActive: true,
    },
  });
  console.log(`  ✓ admin: ${admin.email}`);

  // 2. Satker — 6 satuan kerja BPS Kaltara sebagai unit_kerja level-1
  const satker = load<SatkerRow[]>("satker.json");
  for (const s of satker) {
    await prisma.unitKerja.upsert({
      where: { kodeBps: s.kodeBps },
      update: { name: s.nama, kodeOrg: s.kodeOrg, jenisSatker: s.jenisSatker },
      create: {
        code: s.kodeBps,
        name: s.nama,
        level: 1,
        kodeBps: s.kodeBps,
        kodeOrg: s.kodeOrg,
        jenisSatker: s.jenisSatker,
        createdById: admin.id,
      },
    });
  }
  console.log(`  ✓ satker: ${satker.length}`);

  // 3. Golongan
  const golongan = load<GolonganRow[]>("golongan.json");
  for (const g of golongan) {
    await prisma.golongan.upsert({
      where: { kode: g.kode },
      update: {
        jabatanNormal: g.jabatanNormal,
        batasBawah: g.batasBawah,
        batasAtas: g.batasAtas,
        nilaiDasar: g.nilaiDasar,
      },
      create: g,
    });
  }
  console.log(`  ✓ golongan: ${golongan.length}`);

  // 4. Jenjang jabatan (dipakai modul PAK & ABK)
  const jenjang = load<JenjangRow[]>("jenjang-jabatan.json");
  for (const j of jenjang) {
    await prisma.jenjangJabatan.upsert({
      where: { nama: j.nama },
      update: { kategori: j.kategori, koefisienTahunan: j.koefisienTahunan },
      create: j,
    });
  }
  console.log(`  ✓ jenjang_jabatan: ${jenjang.length}`);

  // 5. Predikat SKP
  const predikat = load<PredikatRow[]>("predikat-skp.json");
  for (const p of predikat) {
    await prisma.predikatSkp.upsert({
      where: { nama: p.nama },
      update: { nilaiSkp: p.nilaiSkp, pengali: p.pengali },
      create: p,
    });
  }
  console.log(`  ✓ predikat_skp: ${predikat.length}`);

  // 6. AK Fungsional — tabel lookup murni (delete + recreate)
  const ak = load<AkRow[]>("ak-fungsional.json");
  await prisma.akFungsional.deleteMany();
  await prisma.akFungsional.createMany({ data: ak });
  console.log(`  ✓ ak_fungsional: ${ak.length}`);

  // 7. Parameter poin — konfigurasi skoring Mutasi/TBIB (delete + recreate)
  const poin = load<PoinRow[]>("parameter-poin.json");
  await prisma.parameterPoin.deleteMany();
  await prisma.parameterPoin.createMany({ data: poin });
  console.log(`  ✓ parameter_poin: ${poin.length}`);

  // 8. Seed user EMPLOYEE — tautkan ke pegawai pertama yang tersedia
  const firstPegawai = await prisma.pegawai.findFirst({
    where: { deletedAt: null },
    orderBy: { createdAt: "asc" },
  });
  if (firstPegawai) {
    const emp = await prisma.user.upsert({
      where: { email: "pegawai@menara.dev" },
      update: {},
      create: {
        id: "00000000-0000-0000-0000-000000000002",
        email: "pegawai@menara.dev",
        password: await bcrypt.hash("Pegawai123!", 12),
        name: firstPegawai.namaLengkap,
        role: AdminRole.EMPLOYEE,
        isActive: true,
        pegawaiId: firstPegawai.id,
      },
    });
    console.log(`  ✓ employee: ${emp.email} → ${firstPegawai.namaLengkap}`);
  } else {
    console.log("  ~ employee user skipped (belum ada data pegawai — jalankan db:import dulu)");
  }

  console.log("\nSeed referensi selesai.");
  console.log("Login admin    : admin@menara.dev / Admin123!");
  console.log("Login employee : pegawai@menara.dev / Pegawai123! (setelah db:import)");
  console.log("Langkah berikutnya: `npm run db:import` untuk impor roster pegawai.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
