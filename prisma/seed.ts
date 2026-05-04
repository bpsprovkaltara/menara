import "dotenv/config";
import { PrismaClient, AdminRole, JenisJabatan, OrganizationRole, StatusPegawai } from "../src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import bcrypt from "bcryptjs";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! });
const prisma = new PrismaClient({ adapter });

async function main() {
  console.log("Seeding Menara HR database...");

  // 1. Super Admin User
  const hashedPassword = await bcrypt.hash("Admin123!", 12);
  const admin = await prisma.user.upsert({
    where: { email: "admin@menara.dev" },
    update: {},
    create: {
      id: "00000000-0000-0000-0000-000000000001",
      email: "admin@menara.dev",
      password: hashedPassword,
      name: "Super Admin",
      role: AdminRole.SUPER_ADMIN,
      isActive: true,
    },
  });
  console.log(`Created admin: ${admin.email}`);

  // 2. Root UnitKerja
  const unitKerjaRoot =
    (await prisma.unitKerja.findFirst({ where: { code: "BPS-PUSAT", deletedAt: null } })) ??
    (await prisma.unitKerja.create({
      data: {
        id: "00000000-0000-0000-0000-000000000010",
        code: "BPS-PUSAT",
        name: "BPS Pusat",
        level: 1,
        parentId: null,
        kepalaId: null,
        sortOrder: 1,
        createdById: admin.id,
      },
    }));
  console.log(`Created unit kerja: ${unitKerjaRoot.name}`);

  const unitKerjaBagian =
    (await prisma.unitKerja.findFirst({ where: { code: "BPS-SDM", deletedAt: null } })) ??
    (await prisma.unitKerja.create({
      data: {
        id: "00000000-0000-0000-0000-000000000011",
        code: "BPS-SDM",
        name: "Biro Sumber Daya Manusia",
        level: 2,
        parentId: unitKerjaRoot.id,
        kepalaId: null,
        sortOrder: 1,
        createdById: admin.id,
      },
    }));
  console.log(`Created unit kerja: ${unitKerjaBagian.name}`);

  // 3. Sample Pegawai
  const pegawai1 = await prisma.pegawai.upsert({
    where: { nip: "198001012005011001" },
    update: {},
    create: {
      id: "00000000-0000-0000-0000-000000000020",
      kinaraUserId: "00000000-0000-0000-0000-000000000100",
      unitKerjaId: unitKerjaBagian.id,
      atasanId: null,
      nip: "198001012005011001",
      nipBps: "BPS-001",
      namaLengkap: "Dr. Budi Santoso, M.Si.",
      email: "budi.santoso@bps.go.id",
      nomorHp: "081234567001",
      jabatan: "Kepala Biro SDM",
      jenisJabatan: JenisJabatan.ADMINISTRATOR,
      golongan: "IV/b",
      eselon: "IIa",
      role: OrganizationRole.ATASAN,
      status: StatusPegawai.AKTIF,
      tanggalMasuk: new Date("2005-01-01"),
    },
  });
  console.log(`Created pegawai: ${pegawai1.namaLengkap}`);

  const pegawai2 = await prisma.pegawai.upsert({
    where: { nip: "199205152015031002" },
    update: {},
    create: {
      id: "00000000-0000-0000-0000-000000000021",
      kinaraUserId: "00000000-0000-0000-0000-000000000101",
      unitKerjaId: unitKerjaBagian.id,
      atasanId: pegawai1.id,
      nip: "199205152015031002",
      nipBps: "BPS-002",
      namaLengkap: "Siti Rahayu, S.Stat.",
      email: "siti.rahayu@bps.go.id",
      nomorHp: "081234567002",
      jabatan: "Analis Kepegawaian",
      jenisJabatan: JenisJabatan.FUNGSIONAL,
      golongan: "III/c",
      eselon: null,
      role: OrganizationRole.PEGAWAI,
      status: StatusPegawai.AKTIF,
      tanggalMasuk: new Date("2015-03-01"),
    },
  });
  console.log(`Created pegawai: ${pegawai2.namaLengkap}`);

  const pegawai3 = await prisma.pegawai.upsert({
    where: { nip: "199708222020121003" },
    update: {},
    create: {
      id: "00000000-0000-0000-0000-000000000022",
      kinaraUserId: "00000000-0000-0000-0000-000000000102",
      unitKerjaId: unitKerjaBagian.id,
      atasanId: pegawai1.id,
      nip: "199708222020121003",
      nipBps: "BPS-003",
      namaLengkap: "Ahmad Fauzi, S.Kom.",
      email: "ahmad.fauzi@bps.go.id",
      nomorHp: "081234567003",
      jabatan: "Pranata Komputer",
      jenisJabatan: JenisJabatan.FUNGSIONAL,
      golongan: "III/a",
      eselon: null,
      role: OrganizationRole.PEGAWAI,
      status: StatusPegawai.AKTIF,
      tanggalMasuk: new Date("2020-12-01"),
    },
  });
  console.log(`Created pegawai: ${pegawai3.namaLengkap}`);

  // 4. Update unit kerja kepala
  await prisma.unitKerja.update({
    where: { id: unitKerjaBagian.id },
    data: { kepalaId: pegawai1.id },
  });

  // 5. Riwayat jabatan for pegawai1
  const existingRiwayat = await prisma.riwayatJabatan.findFirst({
    where: { pegawaiId: pegawai1.id, jabatan: "Kepala Biro SDM" },
  });
  if (!existingRiwayat) {
    await prisma.riwayatJabatan.create({
      data: {
        id: "00000000-0000-0000-0000-000000000030",
        pegawaiId: pegawai1.id,
        unitKerjaId: unitKerjaBagian.id,
        jabatan: "Kepala Biro SDM",
        golongan: "IV/b",
        tglMulai: new Date("2020-01-01"),
        tglSelesai: null,
        keterangan: "Jabatan saat ini",
      },
    });
  }

  console.log("\nSeed selesai.");
  console.log("Login: admin@menara.dev / Admin123!");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
