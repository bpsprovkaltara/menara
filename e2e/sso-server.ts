/**
 * Server Menara kedua dengan SSO aktif, memakai build dan DB E2E yang sama.
 * Bawaannya Accounts tiruan; `E2E_ACCOUNTS_URL` + `E2E_ACCOUNTS_SECRET` menunjuk
 * Accounts sungguhan yang sudah mengenal klien `menara` dan akun Google uji di bawah.
 */
import { AdminRole, AppRole } from "../src/generated/prisma/client";
import { prisma } from "../src/infrastructure/database/prisma/client";
import { CLIENT_ID, CLIENT_SECRET, startFakeAccounts } from "../tests/helpers/fake-accounts";

/** Pegawai tersendiri: `menara_id` adalah `Pegawai.id`, dan ID data demo dipakai spec lain. */
const MENARA_ID = "menara-uji-pegawai";
const { id: unitKerjaId } = await prisma.unitKerja.findFirstOrThrow({ where: { deletedAt: null }, select: { id: true } });
await prisma.pegawai.create({
  data: {
    id: MENARA_ID,
    unitKerjaId,
    nip: "199901012024011001",
    namaLengkap: "Uji Pegawai SSO",
    email: "sso@test.local",
    jabatan: "Pranata Komputer Ahli Pertama",
    jenisJabatan: "FUNGSIONAL",
    golongan: "III/a",
    tanggalMasuk: new Date("2024-01-01"),
    userAkun: {
      create: {
        email: "sso@test.local",
        name: "Uji Pegawai SSO",
        password: "tanpa-kata-sandi",
        legacyRole: AdminRole.EMPLOYEE,
        activeRole: AppRole.PEGAWAI,
        roles: { create: { role: AppRole.PEGAWAI } },
      },
    },
  },
});
await prisma.$disconnect();

const accountsUrl =
  process.env.E2E_ACCOUNTS_URL ??
  (
    await startFakeAccounts({
      "google-pegawai": { sub: "pegawai", menara_id: MENARA_ID },
      "google-tanpa-akses": { sub: "tanpa-akses", menara_id: "menara-uji-tidak-dikenal" },
    })
  ).origin;

const server = Bun.spawn(["bun", "--bun", "next", "start", "-H", "127.0.0.1", "-p", process.env.E2E_SSO_PORT!], {
  env: {
    ...process.env,
    ACCOUNTS_SSO_ENABLED: "true",
    ACCOUNTS_URL: accountsUrl,
    ACCOUNTS_CLIENT_ID: CLIENT_ID,
    ACCOUNTS_CLIENT_SECRET: process.env.E2E_ACCOUNTS_SECRET ?? CLIENT_SECRET,
    ACCOUNTS_ALLOW_PASSWORD_LOGIN: "emergency_only",
  },
  stdio: ["ignore", "inherit", "inherit"],
});
process.exit(await server.exited);
