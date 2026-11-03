import "dotenv/config";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  PrismaClient,
  AdminRole,
  AppRole,
  JenisSatker,
  KategoriJenjang,
  ModulPoin,
  JenisDokumen,
  JenisJabatan,
  JenisKelamin,
  OrganizationRole,
  StatusKepegawaian,
  StatusPegawai,
  StatusPengisian,
  StatusDokumen,
  StatusUjiKompetensi,
  StatusUsulan,
  BasisAngkaKredit,
  SumberDataPak,
} from "../src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { BunPasswordHasher } from "../src/infrastructure/auth/BunPasswordHasher";
import { AKUN_UJI, TEST_PASSWORD, alasanTolakSeedUji } from "./akun-uji";
import {
  poinDariLabel,
  poinDariRentang,
  totalPoin,
} from "../src/shared/utils/skoring";
import { hitungMasaKerja } from "../src/shared/utils/masa-kerja";
import {
  deriveJenisJabatan,
  deriveJenjang,
  derivePimpinanUnit,
  deriveRumpunJabatan,
  kandidatNamaJabatan,
  normalisasiAlias,
} from "../src/shared/utils/jabatan";
import {
  petakanSlotTimOrganik,
  petakanTimOrganik,
  putuskanUpsertTimOrganik,
  rencanakanSeedTimSdm,
  type TimSdmSeedRow,
  type TimOrganikSeedRow,
} from "./seed-tim-organik";

const passwordHasher = new BunPasswordHasher();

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
  jabatanKepala: string;
  induk?: string;
};
type GolonganRow = {
  kode: string;
  jenis: "PNS" | "PPPK";
  jabatanNormal: string | null;
  batasBawah: number | null;
  batasAtas: number | null;
  nilaiDasar: number | null;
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
type FungsiTimRow = { kode: string; nama: string; sortOrder?: number };
type JabatanPenugasanRow = { kode: string; nama: string; sortOrder?: number };
type KepkaAbkTahunRow = {
  tahun: number;
  kebutuhan: number;
};
type KepkaAbkJabatanRow = {
  nama: string;
  sourceRows: number[];
  snapshot: { kebutuhan: number };
  tahun: KepkaAbkTahunRow[];
};
type KepkaAbkSatkerRow = { kodeBps: string; jabatan: KepkaAbkJabatanRow[] };
type KepkaAbkSeed = {
  source: { regulation: string; workbook: string; generatedAt?: string };
  satker: KepkaAbkSatkerRow[];
};

const DEMO_IDS = {
  kepalaProvinsi: "10000000-0000-0000-0000-000000000001",
  statistisiMuda: "10000000-0000-0000-0000-000000000002",
  pranataKomputer: "10000000-0000-0000-0000-000000000003",
  riwayatKepala: "20000000-0000-0000-0000-000000000001",
  riwayatStatistisi: "20000000-0000-0000-0000-000000000002",
  riwayatPranata: "20000000-0000-0000-0000-000000000003",
  dokumenSk: "30000000-0000-0000-0000-000000000001",
  dokumenIjazah: "30000000-0000-0000-0000-000000000002",
  formasiStatistisi: "40000000-0000-0000-0000-000000000001",
  formasiPranata: "40000000-0000-0000-0000-000000000002",
  kebutuhanStatistisi2026: "50000000-0000-0000-0000-000000000001",
  kebutuhanPranata2026: "50000000-0000-0000-0000-000000000002",
  penugasanStatistisi: "60000000-0000-0000-0000-000000000001",
  penugasanPranata: "60000000-0000-0000-0000-000000000002",
  penugasanKepalaProvinsi: "60000000-0000-0000-0000-000000000003",
  pakStatistisi: "70000000-0000-0000-0000-000000000001",
  pakPranata: "70000000-0000-0000-0000-000000000002",
  mutasiStatistisi: "80000000-0000-0000-0000-000000000001",
  mutasiPranata: "80000000-0000-0000-0000-000000000002",
  tbStatistisi: "90000000-0000-0000-0000-000000000001",
  tbPranata: "90000000-0000-0000-0000-000000000002",
  usulanStatistisi: "a0000000-0000-0000-0000-000000000001",
  usulanPranata: "a0000000-0000-0000-0000-000000000002",
} as const;

const DEMO_NIP = {
  kepalaProvinsi: "198001012006041001",
  statistisiMuda: "199203152014102001",
  pranataKomputer: "199508172019021002",
} as const;

function tanggal(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
}

function requireRef<T>(value: T | null | undefined, label: string): T {
  if (!value) throw new Error(`Referensi seed tidak ditemukan: ${label}`);
  return value;
}

function stableUuid(namespace: string, key: string): string {
  const hex = createHash("sha256").update(`${namespace}:${key}`).digest("hex");
  const variant = (Number.parseInt(hex.slice(16, 18), 16) & 0x3f) | 0x80;

  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    `4${hex.slice(13, 16)}`,
    `${variant.toString(16).padStart(2, "0")}${hex.slice(18, 20)}`,
    hex.slice(20, 32),
  ].join("-");
}


function shouldSeedDemoData(): boolean {
  const defaultValue = process.env.NODE_ENV === "production" ? "false" : "true";
  const raw = (process.env.SEED_DEMO_DATA ?? defaultValue).toLowerCase();

  return !["0", "false", "no", "off"].includes(raw);
}

async function seedDefaultAbk(log = true): Promise<void> {
  const abk = load<KepkaAbkSeed>("kepka-182-abk.json");
  const kodeBpsList = abk.satker.map((satker) => satker.kodeBps);
  const [unitKerja, jenjangJabatan] = await Promise.all([
    prisma.unitKerja.findMany({
      where: { kodeBps: { in: kodeBpsList }, deletedAt: null },
    }),
    prisma.jenjangJabatan.findMany(),
  ]);
  const unitByKodeBps = new Map(
    unitKerja.flatMap((unit) => (unit.kodeBps ? [[unit.kodeBps, unit]] : []))
  );
  const jenjangByNama = new Map(jenjangJabatan.map((j) => [j.nama, j]));

  // Katalog jabatan disemai lebih dulu: sebuah kursi menunjuk jabatan, bukan
  // menyimpan namanya sendiri.
  const jabatanByNama = new Map<string, { id: string }>();
  for (const nama of new Set(
    abk.satker.flatMap((satker) => satker.jabatan.map((row) => row.nama))
  )) {
    const kanonis = kandidatNamaJabatan(nama);
    if (!kanonis) continue;
    const jenjangNama = deriveJenjang(kanonis);
    const jenjang = jenjangNama ? jenjangByNama.get(jenjangNama) : null;
    const row = await prisma.jabatan.upsert({
      where: { nama: kanonis },
      create: {
        nama: kanonis,
        rumpun: deriveRumpunJabatan(kanonis),
        jenisJabatan: deriveJenisJabatan(kanonis),
        jenjangJabatanId: jenjang?.id ?? null,
        pimpinanUnit: derivePimpinanUnit(kanonis),
      },
      update: {
        rumpun: deriveRumpunJabatan(kanonis),
        jenisJabatan: deriveJenisJabatan(kanonis),
        jenjangJabatanId: jenjang?.id ?? null,
        pimpinanUnit: derivePimpinanUnit(kanonis),
      },
      select: { id: true },
    });
    jabatanByNama.set(nama, row);
    await prisma.jabatanAlias.upsert({
      where: { alias: normalisasiAlias(nama) },
      create: {
        alias: normalisasiAlias(nama),
        jabatanId: row.id,
        sumber: "ABK",
      },
      update: {},
    });
  }

  let formasiCount = 0;
  let kebutuhanCount = 0;

  for (const satker of abk.satker) {
    const unit = requireRef(unitByKodeBps.get(satker.kodeBps), `satker ${satker.kodeBps}`);

    for (const jabatan of satker.jabatan) {
      const katalog = requireRef(
        jabatanByNama.get(jabatan.nama),
        `jabatan katalog ${jabatan.nama}`
      );
      const dataFormasi = { satkerId: unit.id, jabatanId: katalog.id };
      // Rincian kebutuhan dipecah per jenjang; jenjangnya ikut katalog.
      const jenjangNama = deriveJenjang(jabatan.nama);
      const jenjang = jenjangNama ? jenjangByNama.get(jenjangNama) : null;

      const existingFormasi = await prisma.formasiJabatan.findFirst({
        where: { satkerId: unit.id, jabatanId: katalog.id, deletedAt: null },
      });
      const formasi = existingFormasi
        ? await prisma.formasiJabatan.update({
            where: { id: existingFormasi.id },
            data: dataFormasi,
          })
        : await prisma.formasiJabatan.create({
            data: {
              id: stableUuid(
                "kepka-182-formasi",
                `${satker.kodeBps}:${jabatan.nama}`
              ),
              ...dataFormasi,
            },
          });
      formasiCount++;

      for (const angka of jabatan.tahun) {
        const kebutuhan = await prisma.kebutuhanPegawai.upsert({
          where: {
            formasiJabatanId_tahun: {
              formasiJabatanId: formasi.id,
              tahun: angka.tahun,
            },
          },
          update: {
            kebutuhan: angka.kebutuhan,
          },
          create: {
            id: stableUuid(
              "kepka-182-kebutuhan",
              `${satker.kodeBps}:${angka.tahun}:${jabatan.nama}`
            ),
            formasiJabatanId: formasi.id,
            tahun: angka.tahun,
            kebutuhan: angka.kebutuhan,
          },
        });
        kebutuhanCount++;

        if (jenjang) {
          await prisma.kebutuhanPegawaiDetail.upsert({
            where: {
              kebutuhanPegawaiId_jenjangJabatanId: {
                kebutuhanPegawaiId: kebutuhan.id,
                jenjangJabatanId: jenjang.id,
              },
            },
            update: { jumlah: angka.kebutuhan },
            create: {
              kebutuhanPegawaiId: kebutuhan.id,
              jenjangJabatanId: jenjang.id,
              jumlah: angka.kebutuhan,
            },
          });
          await prisma.kebutuhanPegawaiDetail.deleteMany({
            where: {
              kebutuhanPegawaiId: kebutuhan.id,
              jenjangJabatanId: { not: jenjang.id },
            },
          });
        } else {
          await prisma.kebutuhanPegawaiDetail.deleteMany({
            where: { kebutuhanPegawaiId: kebutuhan.id },
          });
        }
      }
    }
  }

  if (log) {
    console.log(
      `  ✓ ABK ${abk.source.regulation}: ${formasiCount} formasi, ${kebutuhanCount} kebutuhan tahunan`
    );
  }
}

async function seedDemoData(adminId: string) {
  const [provinsi, malinau, golongan, jenjang, predikat, parameterPoin] =
    await Promise.all([
      prisma.unitKerja.findFirst({ where: { kodeBps: "6500", deletedAt: null } }),
      prisma.unitKerja.findFirst({ where: { kodeBps: "6501", deletedAt: null } }),
      prisma.golongan.findMany(),
      prisma.jenjangJabatan.findMany(),
      prisma.predikatSkp.findMany(),
      prisma.parameterPoin.findMany(),
    ]);

  const unitProvinsi = requireRef(provinsi, "unit kerja 6500");
  const unitMalinau = requireRef(malinau, "unit kerja 6501");
  const golonganByKode = new Map(golongan.map((g) => [g.kode, g]));
  const jenjangByNama = new Map(jenjang.map((j) => [j.nama, j]));
  const predikatByNama = new Map(predikat.map((p) => [p.nama, p]));

  const ahliMuda = requireRef(jenjangByNama.get("Ahli Muda"), "jenjang Ahli Muda");
  const ahliPertama = requireRef(
    jenjangByNama.get("Ahli Pertama"),
    "jenjang Ahli Pertama"
  );
  const golonganIva = requireRef(golonganByKode.get("IV/a"), "golongan IV/a");
  const golonganIIId = requireRef(golonganByKode.get("III/d"), "golongan III/d");
  const golonganIIIb = requireRef(golonganByKode.get("III/b"), "golongan III/b");
  const skpSangatBaik = requireRef(
    predikatByNama.get("Sangat Baik"),
    "predikat SKP Sangat Baik"
  );
  const skpBaik = requireRef(predikatByNama.get("Baik"), "predikat SKP Baik");

  const pegawaiDemo = [
    {
      id: DEMO_IDS.kepalaProvinsi,
      nip: DEMO_NIP.kepalaProvinsi,
      nipBps: "999000001",
      unitKerjaId: unitProvinsi.id,
      atasanId: null,
      namaLengkap: "Aulia Rahman, S.ST., M.Si.",
      email: "demo.kepala@menara.dev",
      nomorHp: "081234560001",
      username: "demo.kepala",
      jabatan: "Kepala Bagian Umum BPS Provinsi",
      jabatanPenugasan: null,
      jenisJabatan: JenisJabatan.ADMINISTRATOR,
      jenjangJabatanId: null,
      golongan: golonganIva.kode,
      golonganId: golonganIva.id,
      eselon: "III.a",
      role: OrganizationRole.ATASAN,
      status: StatusPegawai.AKTIF,
      statusKepegawaian: StatusKepegawaian.PNS,
      tempatLahir: "Tarakan",
      tanggalLahir: tanggal("1980-01-01"),
      jenisKelamin: JenisKelamin.LK,
      agama: "Islam",
      alamatAsal: "Kota Tarakan",
      pendidikanTerakhir: "S-2 Manajemen",
      tglIjazah: tanggal("2012-08-20"),
      tmtCpns: tanggal("2006-04-01"),
      tmtGolongan: tanggal("2022-04-01"),
      tmtJabatan: tanggal("2024-01-15"),
      tanggalMasuk: tanggal("2006-04-01"),
      foto: null,
    },
    {
      id: DEMO_IDS.statistisiMuda,
      nip: DEMO_NIP.statistisiMuda,
      nipBps: "999000002",
      unitKerjaId: unitProvinsi.id,
      atasanId: DEMO_IDS.kepalaProvinsi,
      namaLengkap: "Nadya Prameswari, SST",
      email: "demo.statistisi@menara.dev",
      nomorHp: "081234560002",
      username: "demo.statistisi",
      jabatan: "Statistisi Ahli Muda BPS Provinsi",
      jabatanPenugasan: "Ketua Tim Statistik Sosial",
      jenisJabatan: JenisJabatan.FUNGSIONAL,
      jenjangJabatanId: ahliMuda.id,
      golongan: golonganIIId.kode,
      golonganId: golonganIIId.id,
      eselon: null,
      role: OrganizationRole.PEGAWAI,
      status: StatusPegawai.AKTIF,
      statusKepegawaian: StatusKepegawaian.PNS,
      tempatLahir: "Malinau",
      tanggalLahir: tanggal("1992-03-15"),
      jenisKelamin: JenisKelamin.PR,
      agama: "Islam",
      alamatAsal: "Kabupaten Malinau",
      pendidikanTerakhir: "D-IV Statistika",
      tglIjazah: tanggal("2013-09-30"),
      tmtCpns: tanggal("2014-10-01"),
      tmtGolongan: tanggal("2024-04-01"),
      tmtJabatan: tanggal("2023-01-01"),
      tanggalMasuk: tanggal("2014-10-01"),
      foto: null,
    },
    {
      id: DEMO_IDS.pranataKomputer,
      nip: DEMO_NIP.pranataKomputer,
      nipBps: "999000003",
      unitKerjaId: unitMalinau.id,
      atasanId: DEMO_IDS.kepalaProvinsi,
      namaLengkap: "Rizki Fadilah, S.Kom.",
      email: "demo.pranata@menara.dev",
      nomorHp: "081234560003",
      username: "demo.pranata",
      jabatan: "Pranata Komputer Ahli Pertama BPS Kabupaten Malinau",
      jabatanPenugasan: "Pengelola Aplikasi Internal",
      jenisJabatan: JenisJabatan.FUNGSIONAL,
      jenjangJabatanId: ahliPertama.id,
      golongan: golonganIIIb.kode,
      golonganId: golonganIIIb.id,
      eselon: null,
      role: OrganizationRole.PEGAWAI,
      status: StatusPegawai.AKTIF,
      statusKepegawaian: StatusKepegawaian.PNS,
      tempatLahir: "Tanjung Selor",
      tanggalLahir: tanggal("1995-08-17"),
      jenisKelamin: JenisKelamin.LK,
      agama: "Islam",
      alamatAsal: "Kabupaten Bulungan",
      pendidikanTerakhir: "S-1 Teknik Informatika",
      tglIjazah: tanggal("2017-07-15"),
      tmtCpns: tanggal("2019-02-01"),
      tmtGolongan: tanggal("2023-04-01"),
      tmtJabatan: tanggal("2023-07-01"),
      tanggalMasuk: tanggal("2019-02-01"),
      foto: null,
    },
  ];

  for (const pegawai of pegawaiDemo) {
    const { id, nip, ...data } = pegawai;
    await prisma.pegawai.upsert({
      where: { nip, deletedAt: null },
      update: data,
      create: { id, nip, kinaraUserId: null, ...data },
    });
  }

  // Kepala satker demo disiapkan bersama penugasannya di bawah (setelah blok
  // penugasan), mengikuti urutan yang ditegakkan aplikasi: tandai slot kepala →
  // buat penugasan pada slot itu → baru isi `kepalaId`.

  const profilDemo = [
    {
      pegawaiId: DEMO_IDS.statistisiMuda,
      statusPasangan: "Pisah",
      statusOrangTua: "Single",
      pengalamanKetuaTim: true,
      pengelolaAnggaran: false,
      agenPerubahan: "CA",
      statusIst: "Nominasi",
      statusTbIb: "Mengajukan",
    },
    {
      pegawaiId: DEMO_IDS.pranataKomputer,
      statusPasangan: "Single",
      statusOrangTua: "Bersama/1 Prov.",
      pengalamanKetuaTim: false,
      pengelolaAnggaran: true,
      agenPerubahan: "CC",
      statusIst: "IST",
      statusTbIb: "IB",
    },
  ];

  for (const profil of profilDemo) {
    await prisma.profilPengembangan.upsert({
      where: { pegawaiId: profil.pegawaiId },
      update: profil,
      create: profil,
    });
  }

  const riwayatJabatan = [
    {
      id: DEMO_IDS.riwayatKepala,
      pegawaiId: DEMO_IDS.kepalaProvinsi,
      unitKerjaId: unitProvinsi.id,
      jabatan: "Kepala Bagian Umum BPS Provinsi",
      golongan: "IV/a",
      tglMulai: tanggal("2024-01-15"),
      tglSelesai: null,
      keterangan: "Contoh riwayat jabatan aktif",
    },
    {
      id: DEMO_IDS.riwayatStatistisi,
      pegawaiId: DEMO_IDS.statistisiMuda,
      unitKerjaId: unitProvinsi.id,
      jabatan: "Statistisi Ahli Muda BPS Provinsi",
      golongan: "III/d",
      tglMulai: tanggal("2023-01-01"),
      tglSelesai: null,
      keterangan: "Contoh riwayat untuk detail profil SDM",
    },
    {
      id: DEMO_IDS.riwayatPranata,
      pegawaiId: DEMO_IDS.pranataKomputer,
      unitKerjaId: unitMalinau.id,
      jabatan: "Pranata Komputer Ahli Pertama",
      golongan: "III/b",
      tglMulai: tanggal("2023-07-01"),
      tglSelesai: null,
      keterangan: "Contoh riwayat jabatan fungsional",
    },
  ];

  for (const riwayat of riwayatJabatan) {
    const { id, ...data } = riwayat;
    await prisma.riwayatJabatan.upsert({
      where: { id },
      update: data,
      create: { id, ...data },
    });
  }

  const dokumenDemo = [
    {
      id: DEMO_IDS.dokumenSk,
      pegawaiId: DEMO_IDS.statistisiMuda,
      uploadedById: adminId,
      jenis: JenisDokumen.SK_PENGANGKATAN,
      nama: "SK Pengangkatan Contoh Nadya Prameswari",
      fileUrl: "https://example.com/menara/demo/sk-pengangkatan-nadya.pdf",
      fileSize: 245_760,
      mimeType: "application/pdf",
      keterangan: "Dokumen demo untuk modul dokumen kepegawaian",
    },
    {
      id: DEMO_IDS.dokumenIjazah,
      pegawaiId: DEMO_IDS.pranataKomputer,
      uploadedById: adminId,
      jenis: JenisDokumen.IJAZAH,
      nama: "Ijazah Contoh Rizki Fadilah",
      fileUrl: "https://example.com/menara/demo/ijazah-rizki.pdf",
      fileSize: 198_144,
      mimeType: "application/pdf",
      keterangan: "Dokumen demo untuk kelengkapan profil pegawai",
    },
  ];

  for (const dokumen of dokumenDemo) {
    const { id, ...data } = dokumen;
    await prisma.dokumenKepegawaian.upsert({
      where: { id },
      update: data,
      create: { id, ...data },
    });
  }

  const formasiStatistisi = requireRef(
    await prisma.formasiJabatan.findFirst({
      where: {
        satkerId: unitProvinsi.id,
        jabatan: { nama: "Statistisi Ahli Muda" },
        deletedAt: null,
      },
    }),
    "formasi Statistisi Ahli Muda 6500"
  );
  const formasiPranata = requireRef(
    await prisma.formasiJabatan.findFirst({
      where: {
        satkerId: unitMalinau.id,
        jabatan: { nama: "Pranata Komputer Ahli Pertama" },
        deletedAt: null,
      },
    }),
    "formasi Pranata Komputer Ahli Pertama 6501"
  );

  const penugasanDemo = [
    {
      id: DEMO_IDS.penugasanStatistisi,
      formasiJabatanId: formasiStatistisi.id,
      pegawaiId: DEMO_IDS.statistisiMuda,
      statusPengisian: StatusPengisian.DEFINITIF,
      tglMulai: tanggal("2023-01-01"),
      tglSelesai: null,
    },
    {
      id: DEMO_IDS.penugasanPranata,
      formasiJabatanId: formasiPranata.id,
      pegawaiId: DEMO_IDS.pranataKomputer,
      statusPengisian: StatusPengisian.PENUGASAN,
      tglMulai: tanggal("2024-01-01"),
      tglSelesai: null,
    },
  ];

  for (const penugasan of penugasanDemo) {
    const { id, ...data } = penugasan;
    await prisma.penugasanJabatan.upsert({
      where: { id },
      update: data,
      create: { id, ...data },
    });
  }

  // Kepala satker provinsi. Pengisinya dibuat sebagai penugasan nyata pada
  // formasi berjabatan sama dengan `unitProvinsi.jabatanKepalaId`, supaya
  // data demo memenuhi aturan `TetapkanKepalaUnit` — bukan `kepalaId` yang
  // menggantung tanpa jabatan.
  const formasiKepalaProvinsi = unitProvinsi.jabatanKepalaId
    ? await prisma.formasiJabatan.findFirst({
        where: {
          satkerId: unitProvinsi.id,
          jabatanId: unitProvinsi.jabatanKepalaId,
          deletedAt: null,
        },
      })
    : null;
  if (formasiKepalaProvinsi) {
    const penugasanKepala = {
      formasiJabatanId: formasiKepalaProvinsi.id,
      pegawaiId: DEMO_IDS.kepalaProvinsi,
      statusPengisian: StatusPengisian.DEFINITIF,
      tglMulai: tanggal("2022-01-01"),
      tglSelesai: null,
    };
    await prisma.penugasanJabatan.upsert({
      where: { id: DEMO_IDS.penugasanKepalaProvinsi },
      update: penugasanKepala,
      create: { id: DEMO_IDS.penugasanKepalaProvinsi, ...penugasanKepala },
    });
    await prisma.unitKerja.update({
      where: { id: unitProvinsi.id },
      data: {
        kepalaId: DEMO_IDS.kepalaProvinsi,
      },
    });
  } else {
    console.warn(
      "  ! formasi 'Kepala BPS ...' 6500 tidak ditemukan — kepala satker demo dilewati"
    );
  }

  const pakDemo = [
    {
      id: DEMO_IDS.pakStatistisi,
      pegawaiId: DEMO_IDS.statistisiMuda,
      golonganId: golonganIIId.id,
      tanggalPak: tanggal("2025-12-31"),
      nilaiPakLama: 215.5,
      nilaiAkIntegrasi: 18.75,
      bahanDinilai: "PAK demo sampai Desember 2025",
    },
    {
      id: DEMO_IDS.pakPranata,
      pegawaiId: DEMO_IDS.pranataKomputer,
      golonganId: golonganIIIb.id,
      tanggalPak: tanggal("2025-12-31"),
      nilaiPakLama: 87.25,
      nilaiAkIntegrasi: 9.5,
      bahanDinilai: "PAK demo sampai Desember 2025",
    },
  ];

  for (const pak of pakDemo) {
    const { id, ...data } = pak;
    const pegawaiPak = await prisma.pegawai.findUniqueOrThrow({
      where: { id: data.pegawaiId },
      include: { jenjangJabatan: true, golonganRef: true },
    });
    const nilaiAkKumulatif = data.nilaiPakLama + data.nilaiAkIntegrasi;
    const canonicalData = {
      ...data,
      periodeAkhir: data.tanggalPak,
      nilaiAkKumulatif,
      targetAkSnapshot: pegawaiPak.golonganRef?.batasAtas ?? null,
      basisAk: BasisAngkaKredit.ABSOLUT,
      sumberData: SumberDataPak.LEGACY,
      pegawaiNipSnapshot: pegawaiPak.nip,
      pegawaiNamaSnapshot: pegawaiPak.namaLengkap,
      jenjangJabatanId: pegawaiPak.jenjangJabatanId,
      jenjangNamaSnapshot: pegawaiPak.jenjangJabatan?.nama ?? null,
      golonganKodeSnapshot:
        pegawaiPak.golonganRef?.kode ?? pegawaiPak.golongan,
      koefisienTahunanSnapshot:
        pegawaiPak.jenjangJabatan?.koefisienTahunan ?? null,
    };
    await prisma.penetapanPak.upsert({
      where: { id },
      update: canonicalData,
      create: { id, ...canonicalData },
    });
  }

  // Capaian AK bulanan demo: 12 baris per (pegawai, tahun), sumber SKP,
  // akFinal = koefisien_tahunan/12 × pengali (koef dari jenjang pegawai).
  const akDemo = [
    {
      pegawaiId: DEMO_IDS.statistisiMuda,
      tahun: 2024,
      predikatSkpId: skpBaik.id,
      pengali: skpBaik.pengali,
    },
    {
      pegawaiId: DEMO_IDS.statistisiMuda,
      tahun: 2025,
      predikatSkpId: skpSangatBaik.id,
      pengali: skpSangatBaik.pengali,
    },
    {
      pegawaiId: DEMO_IDS.pranataKomputer,
      tahun: 2025,
      predikatSkpId: skpBaik.id,
      pengali: skpBaik.pengali,
    },
  ];

  for (const ak of akDemo) {
    const peg = await prisma.pegawai.findUnique({
      where: { id: ak.pegawaiId },
      include: { jenjangJabatan: { select: { koefisienTahunan: true } } },
    });
    const koef = peg?.jenjangJabatan?.koefisienTahunan;
    if (koef == null) continue;
    const akFinal = Math.round((koef / 12) * ak.pengali * 1e4) / 1e4;

    for (let bulan = 1; bulan <= 12; bulan++) {
      await prisma.akBulanan.upsert({
        where: {
          pegawaiId_tahun_bulan: {
            pegawaiId: ak.pegawaiId,
            tahun: ak.tahun,
            bulan,
          },
        },
        update: { predikatSkpId: ak.predikatSkpId, akFinal, sumberAk: "SKP" },
        create: {
          pegawaiId: ak.pegawaiId,
          tahun: ak.tahun,
          bulan,
          predikatSkpId: ak.predikatSkpId,
          akFinal,
          sumberAk: "SKP",
        },
      });
    }
  }

  const pegawaiDenganProfil = await prisma.pegawai.findMany({
    where: {
      id: { in: [DEMO_IDS.statistisiMuda, DEMO_IDS.pranataKomputer] },
    },
    include: { profilPengembangan: true },
  });
  const pegawaiById = new Map(pegawaiDenganProfil.map((pegawai) => [pegawai.id, pegawai]));

  function skorMutasi(pegawaiId: string): number {
    const pegawai = requireRef(pegawaiById.get(pegawaiId), `pegawai ${pegawaiId}`);
    const durasi = hitungMasaKerja(pegawai.tmtCpns);
    const masaKerjaBulan = durasi ? durasi.tahun * 12 + durasi.bulan : null;
    const profil = pegawai.profilPengembangan;

    return totalPoin([
      poinDariRentang(parameterPoin, "Masa Kerja", masaKerjaBulan),
      poinDariLabel(parameterPoin, "Pasangan", profil?.statusPasangan ?? null),
      poinDariLabel(parameterPoin, "Orang Tua", profil?.statusOrangTua ?? null),
    ]);
  }

  function skorTugasBelajar(pegawaiId: string): number {
    const pegawai = requireRef(pegawaiById.get(pegawaiId), `pegawai ${pegawaiId}`);
    const profil = pegawai.profilPengembangan;

    return totalPoin([
      poinDariLabel(
        parameterPoin,
        "Pengalaman Ketua Tim",
        profil?.pengalamanKetuaTim ? "Sudah" : "Belum"
      ),
      poinDariLabel(
        parameterPoin,
        "Pengelola Anggaran",
        profil?.pengelolaAnggaran ? "Sudah" : "Belum"
      ),
      poinDariLabel(parameterPoin, "CA/CC", profil?.agenPerubahan ?? "Belum"),
      poinDariLabel(
        parameterPoin,
        "IST Propinsi/Kabupaten",
        profil?.statusIst ?? "Belum"
      ),
    ]);
  }

  const penilaianMutasiDemo = [
    {
      id: DEMO_IDS.mutasiStatistisi,
      pegawaiId: DEMO_IDS.statistisiMuda,
      periode: "2026-S1",
      totalPoin: skorMutasi(DEMO_IDS.statistisiMuda),
      jenisMutasi: "Antar Satker Dalam Provinsi",
      pengajuanMutasi: "Mengajukan pindah ke BPS Kabupaten Malinau",
    },
    {
      id: DEMO_IDS.mutasiPranata,
      pegawaiId: DEMO_IDS.pranataKomputer,
      periode: "2026-S1",
      totalPoin: skorMutasi(DEMO_IDS.pranataKomputer),
      jenisMutasi: "Internal Satker",
      pengajuanMutasi: "Prioritas pengisian gap pranata komputer",
    },
  ];

  for (const penilaian of penilaianMutasiDemo) {
    const { id, ...data } = penilaian;
    await prisma.penilaianMutasi.upsert({
      where: {
        pegawaiId_periode: {
          pegawaiId: data.pegawaiId,
          periode: data.periode,
        },
      },
      update: data,
      create: { id, ...data },
    });
  }

  const penilaianTugasBelajarDemo = [
    {
      id: DEMO_IDS.tbStatistisi,
      pegawaiId: DEMO_IDS.statistisiMuda,
      periode: "2026",
      totalPoin: skorTugasBelajar(DEMO_IDS.statistisiMuda),
      jenjangTujuan: "S-2 Statistika Terapan",
    },
    {
      id: DEMO_IDS.tbPranata,
      pegawaiId: DEMO_IDS.pranataKomputer,
      periode: "2026",
      totalPoin: skorTugasBelajar(DEMO_IDS.pranataKomputer),
      jenjangTujuan: "S-2 Sistem Informasi",
    },
  ];

  for (const penilaian of penilaianTugasBelajarDemo) {
    const { id, ...data } = penilaian;
    await prisma.penilaianTugasBelajar.upsert({
      where: {
        pegawaiId_periode: {
          pegawaiId: data.pegawaiId,
          periode: data.periode,
        },
      },
      update: data,
      create: { id, ...data },
    });
  }

  // Demo usulan kenaikan pangkat
  // ponytail: upsert by id — idempotent re-seeding
  const golonganIVa = await prisma.golongan.findUnique({
    where: { jenis_kode: { jenis: "PNS", kode: "IV/a" } },
  });
  const golonganIIIc = await prisma.golongan.findFirst({ where: { kode: "III/c" } });
  const periodeDemo = await prisma.periodeKenaikanPangkat.findFirst({
    where: { aktif: true },
    orderBy: { tanggalEfektif: "asc" },
  });

  const usulanDemo = [
    {
      id: DEMO_IDS.usulanStatistisi,
      pegawaiId: DEMO_IDS.statistisiMuda,
      periodeId: periodeDemo?.id ?? null,
      golonganAwalId: golonganIIId.id,
      golonganTujuanId: golonganIVa?.id ?? null,
      akSaatUsul: 234.25,
      statusAk: true,
      statusDokumen: StatusDokumen.LENGKAP,
      statusUjiKompetensi: StatusUjiKompetensi.TIDAK_PERLU,
      statusUsulan: StatusUsulan.SIAP_VERIFIKASI,
      pegawaiNipSnapshot: DEMO_NIP.statistisiMuda,
      pegawaiNamaSnapshot: "Nadya Prameswari, SST",
      golonganAwalKodeSnapshot: golonganIIId.kode,
      golonganTujuanKodeSnapshot: golonganIVa?.kode ?? null,
      periodeNamaSnapshot: periodeDemo?.nama ?? null,
      periodeTanggalEfektifSnapshot: periodeDemo?.tanggalEfektif ?? null,
      akFormulaVersion: "AK_USULAN_V1",
      computedAt: tanggal("2026-01-01"),
      catatanVerifikator: "Siap diverifikasi admin.",
      createdBy: null,
    },
    {
      id: DEMO_IDS.usulanPranata,
      pegawaiId: DEMO_IDS.pranataKomputer,
      periodeId: null,
      golonganAwalId: golonganIIIb.id,
      golonganTujuanId: golonganIIIc?.id ?? null,
      akSaatUsul: 96.75,
      statusAk: false,
      statusDokumen: StatusDokumen.BELUM_LENGKAP,
      statusUjiKompetensi: StatusUjiKompetensi.TIDAK_PERLU,
      statusUsulan: StatusUsulan.DRAFT,
      pegawaiNipSnapshot: DEMO_NIP.pranataKomputer,
      pegawaiNamaSnapshot: "Rizki Fadilah, S.Kom.",
      golonganAwalKodeSnapshot: golonganIIIb.kode,
      golonganTujuanKodeSnapshot: golonganIIIc?.kode ?? null,
      periodeNamaSnapshot: null,
      periodeTanggalEfektifSnapshot: null,
      akFormulaVersion: "AK_USULAN_V1",
      computedAt: tanggal("2026-01-01"),
      catatanVerifikator: null,
      createdBy: null,
    },
  ];

  for (const u of usulanDemo) {
    const { id, ...data } = u;
    await prisma.usulanKenaikanPangkat.upsert({
      where: { id },
      update: data,
      create: { id, ...data },
    });
  }

  await seedDemoTimKerja({
    unitProvinsiId: unitProvinsi.id,
    unitMalinauId: unitMalinau.id,
  });

  console.log("  ✓ demo pegawai/profil: 3 pegawai, 2 profil");
  console.log("  ✓ demo dokumen/riwayat: 2 dokumen, 3 riwayat");
  console.log("  ✓ demo ABK: 2 penugasan pada formasi Kepka 182");
  console.log("  ✓ demo PAK: 2 penetapan, 3 SKP tahunan");
  console.log("  ✓ demo mutasi/TB: 2 penilaian mutasi, 2 penilaian tugas belajar");
  console.log("  ✓ demo usulan KP: 2 usulan (1 SIAP_VERIFIKASI, 1 DRAFT)");
  console.log("  ✓ demo tim kerja: Nadya Ketua Tim Statistik Sosial, Rizki Pengelola di Tim IPDS");
}

async function seedDemoTimKerja(input: {
  unitProvinsiId: string;
  unitMalinauId: string;
}): Promise<void> {
  const [katalog, fungsi] = await Promise.all([
    prisma.jabatanPenugasan.findMany({
      where: {
        deletedAt: null,
        kode: { in: ["KETUA", "ANGGOTA", "PENGELOLA_APLIKASI"] },
      },
    }),
    prisma.fungsiTim.findMany({
      where: { deletedAt: null, kode: { in: ["SOSIAL", "IPDS"] } },
    }),
  ]);
  const slotByKode = new Map(katalog.map((row) => [row.kode, row]));
  const fungsiByKode = new Map(fungsi.map((row) => [row.kode, row]));
  const ketua = requireRef(slotByKode.get("KETUA"), "jabatan penugasan KETUA");
  const anggota = requireRef(slotByKode.get("ANGGOTA"), "jabatan penugasan ANGGOTA");
  const pengelola = requireRef(
    slotByKode.get("PENGELOLA_APLIKASI"),
    "jabatan penugasan PENGELOLA_APLIKASI",
  );

  const cakupan: JenisSatker[] = [
    JenisSatker.PROVINSI,
    JenisSatker.KABUPATEN,
    JenisSatker.KOTA,
  ];

  const timSosialId = stableUuid("tim-kerja", "statistik-sosial");
  await prisma.timKerja.upsert({
    where: { id: timSosialId },
    update: {
      nama: "Tim Statistik Sosial",
      fungsiTimId: fungsiByKode.get("SOSIAL")?.id ?? null,
      berlakuPadaJenisSatker: cakupan,
      deletedAt: null,
    },
    create: {
      id: timSosialId,
      nama: "Tim Statistik Sosial",
      fungsiTimId: fungsiByKode.get("SOSIAL")?.id ?? null,
      berlakuPadaJenisSatker: cakupan,
    },
  });
  for (const slot of [ketua, anggota]) {
    await prisma.timJabatanPenugasan.upsert({
      where: {
        timKerjaId_jabatanPenugasanId: {
          timKerjaId: timSosialId,
          jabatanPenugasanId: slot.id,
        },
      },
      update: {},
      create: { timKerjaId: timSosialId, jabatanPenugasanId: slot.id },
    });
  }

  const timIpdsId = stableUuid("tim-kerja", "ipds");
  await prisma.timKerja.upsert({
    where: { id: timIpdsId },
    update: {
      nama: "Tim IPDS",
      fungsiTimId: fungsiByKode.get("IPDS")?.id ?? null,
      berlakuPadaJenisSatker: cakupan,
      deletedAt: null,
    },
    create: {
      id: timIpdsId,
      nama: "Tim IPDS",
      fungsiTimId: fungsiByKode.get("IPDS")?.id ?? null,
      berlakuPadaJenisSatker: cakupan,
    },
  });
  for (const slot of [ketua, anggota, pengelola]) {
    await prisma.timJabatanPenugasan.upsert({
      where: {
        timKerjaId_jabatanPenugasanId: {
          timKerjaId: timIpdsId,
          jabatanPenugasanId: slot.id,
        },
      },
      update: {},
      create: { timKerjaId: timIpdsId, jabatanPenugasanId: slot.id },
    });
  }

  const keanggotaanNadyaId = stableUuid(
    "keanggotaan-tim",
    `${DEMO_IDS.statistisiMuda}:statistik-sosial:KETUA`,
  );
  await prisma.keanggotaanTim.upsert({
    where: { id: keanggotaanNadyaId },
    update: {
      timKerjaId: timSosialId,
      unitKerjaId: input.unitProvinsiId,
      pegawaiId: DEMO_IDS.statistisiMuda,
      jabatanPenugasanId: ketua.id,
      tglSelesai: null,
    },
    create: {
      id: keanggotaanNadyaId,
      timKerjaId: timSosialId,
      unitKerjaId: input.unitProvinsiId,
      pegawaiId: DEMO_IDS.statistisiMuda,
      jabatanPenugasanId: ketua.id,
      sumber: "MANUAL",
      tglMulai: tanggal("2023-01-01"),
    },
  });

  const keanggotaanRizkiId = stableUuid(
    "keanggotaan-tim",
    `${DEMO_IDS.pranataKomputer}:ipds:PENGELOLA_APLIKASI`,
  );
  await prisma.keanggotaanTim.upsert({
    where: { id: keanggotaanRizkiId },
    update: {
      timKerjaId: timIpdsId,
      unitKerjaId: input.unitMalinauId,
      pegawaiId: DEMO_IDS.pranataKomputer,
      jabatanPenugasanId: pengelola.id,
      tglSelesai: null,
    },
    create: {
      id: keanggotaanRizkiId,
      timKerjaId: timIpdsId,
      unitKerjaId: input.unitMalinauId,
      pegawaiId: DEMO_IDS.pranataKomputer,
      jabatanPenugasanId: pengelola.id,
      sumber: "MANUAL",
      tglMulai: tanggal("2023-07-01"),
    },
  });
}

/** Upsert akun uji; idempoten dan mengembalikan peran/status/sandi ke nilai fixture. */
async function seedAkunUji() {
  const legacy = { SUPER_ADMIN: AdminRole.SUPER_ADMIN, ADMIN: AdminRole.HR_VIEWER, KEPALA: AdminRole.HR_VIEWER, PEGAWAI: AdminRole.EMPLOYEE } as const;
  const passwordHash = await passwordHasher.hash(TEST_PASSWORD);
  for (const akun of AKUN_UJI) {
    const pegawaiId = akun.pegawai ? DEMO_IDS[akun.pegawai] : null;
    // pegawai_id unik: lepaskan dari akun demo lama (mis. pegawai@menara.dev).
    if (pegawaiId) {
      await prisma.user.updateMany({
        where: { pegawaiId, email: { not: akun.email } },
        data: { pegawaiId: null },
      });
    }
    const data = {
      name: akun.nama,
      password: passwordHash,
      legacyRole: legacy[akun.peran],
      activeRole: AppRole[akun.peran],
      isActive: akun.aktif,
      pegawaiId,
    };
    const user = await prisma.user.upsert({
      where: { email: akun.email, deletedAt: null },
      update: data,
      create: { id: akun.id, email: akun.email, ...data },
    });
    await prisma.userRole.deleteMany({ where: { userId: user.id, role: { not: AppRole[akun.peran] } } });
    await prisma.userRole.upsert({
      where: { userId_role: { userId: user.id, role: AppRole[akun.peran] } },
      update: {},
      create: { userId: user.id, role: AppRole[akun.peran] },
    });
  }
  console.log(`  ✓ akun uji: ${AKUN_UJI.length} (sandi ${TEST_PASSWORD})`);
}

async function main() {
  console.log("Seeding Menara — data referensi dan contoh modul...");

  // Data demo dan akun uji hanya untuk DB lokal (TESTING.md §4); diperiksa
  // sebelum tulisan pertama. Bootstrap tanpa demo tetap jalan di produksi.
  const alasanTolak = shouldSeedDemoData() ? alasanTolakSeedUji(process.env) : null;
  if (alasanTolak) {
    throw new Error(`Seed data demo/akun uji ditolak: ${alasanTolak}. Set SEED_DEMO_DATA=false untuk bootstrap saja.`);
  }

  // Override kredensial admin dari env untuk produksi; fallback ke nilai dev.
  if (process.env.NODE_ENV === "production" && !process.env.SEED_ADMIN_PASSWORD) {
    throw new Error("SEED_ADMIN_PASSWORD wajib diisi saat NODE_ENV=production.");
  }
  const adminEmail = process.env.SEED_ADMIN_EMAIL ?? "admin@menara.dev";
  const adminPassword = process.env.SEED_ADMIN_PASSWORD ?? "Admin123!";

  // 1. Super Admin (akun dashboard)
  const admin = await prisma.user.upsert({
    where: { email: adminEmail, deletedAt: null },
    update: {
      legacyRole: AdminRole.SUPER_ADMIN,
      activeRole: AppRole.SUPER_ADMIN,
    },
    create: {
      id: "00000000-0000-0000-0000-000000000001",
      email: adminEmail,
      password: await passwordHasher.hash(adminPassword),
      name: "Super Admin",
      legacyRole: AdminRole.SUPER_ADMIN,
      activeRole: AppRole.SUPER_ADMIN,
      isActive: true,
    },
  });
  await prisma.userRole.upsert({
    where: {
      userId_role: { userId: admin.id, role: AppRole.SUPER_ADMIN },
    },
    update: {},
    create: { userId: admin.id, role: AppRole.SUPER_ADMIN },
  });
  console.log(`  ✓ admin: ${admin.email}`);

  // 2. Satker — 6 satuan kerja BPS Kaltara sebagai unit_kerja level-1
  const satker = load<SatkerRow[]>("satker.json");
  for (const s of satker) {
    await prisma.unitKerja.upsert({
      where: { kodeBps: s.kodeBps, deletedAt: null },
      update: { name: s.nama, kodeOrg: s.kodeOrg, jenisSatker: s.jenisSatker, wilayah: s.wilayah },
      create: {
        code: s.kodeBps,
        name: s.nama,
        level: 1,
        kodeBps: s.kodeBps,
        kodeOrg: s.kodeOrg,
        jenisSatker: s.jenisSatker,
        wilayah: s.wilayah,
        createdById: admin.id,
      },
    });
  }
  console.log(`  ✓ satker: ${satker.length}`);

  // 3. Golongan
  const golongan = load<GolonganRow[]>("golongan.json");
  for (const g of golongan) {
    await prisma.golongan.upsert({
      where: { jenis_kode: { jenis: g.jenis, kode: g.kode } },
      update: {
        jabatanNormal: g.jabatanNormal,
        batasBawah: g.batasBawah,
        batasAtas: g.batasAtas,
        nilaiDasar: g.nilaiDasar,
      },
      create: {
        kode: g.kode,
        jenis: g.jenis,
        jabatanNormal: g.jabatanNormal,
        batasBawah: g.batasBawah,
        batasAtas: g.batasAtas,
        nilaiDasar: g.nilaiDasar,
      },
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

  // 8. Default ABK regulatif — dipakai development maupun production.
  await seedDefaultAbk();

  // 8a. Pohon satker Peraturan BPS 5/2023 (Pasal 8) + jabatan kepala unit.
  const jabatanIdByNama = async (nama: string) => {
    const row = await prisma.jabatan.findUnique({ where: { nama }, select: { id: true } });
    if (!row) throw new Error(`Seed: jabatan kepala "${nama}" belum ada di katalog.`);
    return row.id;
  };
  const satkerIdByKodeBps = new Map(
    (
      await prisma.unitKerja.findMany({
        where: { kodeBps: { not: null }, deletedAt: null },
        select: { id: true, kodeBps: true },
      })
    ).map((u) => [u.kodeBps!, u.id])
  );
  for (const s of satker) {
    await prisma.unitKerja.update({
      where: { id: satkerIdByKodeBps.get(s.kodeBps)! },
      data: {
        jabatanKepalaId: await jabatanIdByNama(s.jabatanKepala),
        parentId: s.induk ? satkerIdByKodeBps.get(s.induk)! : null,
        level: s.induk ? 2 : 1,
      },
    });
  }
  console.log(`  ✓ pohon unit: ${satker.length} satker`);

  // 8b. Master periode kenaikan pangkat (demo + regulatif sesuai PerBKN 4/2025)
  // ponytail: upsert by unique(tahun, tanggalEfektif) — safe to re-run
  const demoPeriodes: Array<{
    tahun: number;
    nama: string;
    tanggalEfektif: Date;
    aktif: boolean;
  }> = [
    { tahun: 2025, nama: "Periode April 2025",    tanggalEfektif: new Date("2025-04-01"), aktif: true },
    { tahun: 2025, nama: "Periode Juli 2025",     tanggalEfektif: new Date("2025-07-01"), aktif: true },
    { tahun: 2025, nama: "Periode Oktober 2025",  tanggalEfektif: new Date("2025-10-01"), aktif: true },
    { tahun: 2026, nama: "Periode Januari 2026",  tanggalEfektif: new Date("2026-01-01"), aktif: true },
    { tahun: 2026, nama: "Periode April 2026",    tanggalEfektif: new Date("2026-04-01"), aktif: true },
    { tahun: 2026, nama: "Periode Juli 2026",     tanggalEfektif: new Date("2026-07-01"), aktif: true },
    { tahun: 2026, nama: "Periode Oktober 2026",  tanggalEfektif: new Date("2026-10-01"), aktif: true },
    { tahun: 2027, nama: "Periode Januari 2027",  tanggalEfektif: new Date("2027-01-01"), aktif: true },
    { tahun: 2027, nama: "Periode April 2027",    tanggalEfektif: new Date("2027-04-01"), aktif: true },
  ];
  for (const p of demoPeriodes) {
    await prisma.periodeKenaikanPangkat.upsert({
      where: { tahun_tanggalEfektif: { tahun: p.tahun, tanggalEfektif: p.tanggalEfektif } },
      update: { nama: p.nama, aktif: p.aktif },
      create: p,
    });
  }
  console.log(`  ✓ periode_kenaikan_pangkat: ${demoPeriodes.length}`);

  // 8c. Fungsi tim (referensi) — kategori teknis tim, dipakai lintas satker.
  // Idempoten by natural key `kode` dengan id deterministik (stableUuid).
  // `kode` unik hanya lewat partial index `fungsi_tim_kode_key`
  // (WHERE deleted_at IS NULL), bukan @unique di schema — jadi tidak bisa
  // dipakai sebagai where upsert; pakai pola find-then-update/create seperti
  // formasi Kepka 182 di seedDefaultAbk.
  const fungsiTimRows = load<FungsiTimRow[]>("fungsi-tim.json");
  for (const row of fungsiTimRows) {
    const existing = await prisma.fungsiTim.findFirst({
      where: { kode: row.kode, deletedAt: null },
    });
    if (existing) {
      await prisma.fungsiTim.update({
        where: { id: existing.id },
        data: { nama: row.nama, sortOrder: row.sortOrder ?? 65535 },
      });
    } else {
      await prisma.fungsiTim.create({
        data: {
          id: stableUuid("fungsi-tim", row.kode),
          kode: row.kode,
          nama: row.nama,
          sortOrder: row.sortOrder ?? 65535,
        },
      });
    }
  }
  console.log(`  ✓ fungsi_tim: ${fungsiTimRows.length}`);

  // 8d. Tim organik regulatif — idempoten by kode eksternal (partial unique).
  // Semua referensi diselesaikan lebih dulu agar jabatan kanonis yang tidak
  // ditemukan memblokir seed sebelum satu pun baris tim ditulis.
  const timOrganikRows = load<TimOrganikSeedRow[]>("tim-organik.json");
  const [fungsiTimOrganik, jabatanKetuaTimOrganik] = await Promise.all([
    prisma.fungsiTim.findMany({
      where: {
        kode: { in: [...new Set(timOrganikRows.map((row) => row.fungsiTim))] },
        deletedAt: null,
      },
      select: { id: true, kode: true },
    }),
    prisma.jabatan.findMany({
      where: {
        nama: { in: [...new Set(timOrganikRows.map((row) => row.jabatanKetua))] },
      },
      select: { id: true, nama: true },
    }),
  ]);
  const timOrganik = petakanTimOrganik(
    timOrganikRows,
    fungsiTimOrganik,
    jabatanKetuaTimOrganik,
  );
  const timOrganikTersimpan: Array<{ id: string }> = [];
  for (const row of timOrganik) {
    const seedId = stableUuid("tim-kerja", row.kodeEksternal);
    const [activeRow, deterministicRow] = await Promise.all([
      prisma.timKerja.findFirst({
        where: { kodeEksternal: row.kodeEksternal, deletedAt: null },
        select: { id: true },
      }),
      prisma.timKerja.findUnique({
        where: { id: seedId },
        select: { id: true },
      }),
    ]);
    const upsert = putuskanUpsertTimOrganik({
      seedId,
      activeRow,
      deterministicRow,
    });
    const data = {
      kodeEksternal: row.kodeEksternal,
      nama: row.nama,
      fungsiTimId: row.fungsiTimId,
      jabatanKetuaId: row.jabatanKetuaId,
      berlakuPadaJenisSatker: row.berlakuPadaJenisSatker,
      deletedAt: null,
    };
    if (upsert.action === "update") {
      await prisma.timKerja.update({ where: { id: upsert.id }, data });
    } else {
      await prisma.timKerja.create({
        data: {
          id: upsert.id,
          ...data,
        },
      });
    }
    timOrganikTersimpan.push({ id: upsert.id });
  }
  console.log(`  ✓ tim_organik: ${timOrganik.length}`);

  // 8d'. Tim SDM — tim fungsi provinsi tanpa jabatan ketua. Dasar: tidak diatur.
  const timSdmSeed = load<TimSdmSeedRow>("tim-sdm.json");
  const fungsiTimSdm = await prisma.fungsiTim.findMany({
    where: { kode: timSdmSeed.fungsiTim, deletedAt: null },
    select: { id: true, kode: true },
  });
  const timSdmSeedId = stableUuid("tim-kerja", timSdmSeed.kodeEksternal);
  const [timSdmAktif, timSdmDeterministik] = await Promise.all([
    prisma.timKerja.findFirst({
      where: { kodeEksternal: timSdmSeed.kodeEksternal, deletedAt: null },
      select: { id: true },
    }),
    prisma.timKerja.findUnique({
      where: { id: timSdmSeedId },
      select: { id: true },
    }),
  ]);
  const rencanaTimSdm = rencanakanSeedTimSdm({
    seedId: timSdmSeedId,
    row: timSdmSeed,
    fungsiTim: fungsiTimSdm,
    activeRow: timSdmAktif,
    deterministicRow: timSdmDeterministik,
    timOrganik: timOrganikTersimpan,
  });
  const timSdmData = {
    ...rencanaTimSdm.data,
    deletedAt: null,
  };
  if (rencanaTimSdm.upsert.action === "update") {
    await prisma.timKerja.update({
      where: { id: rencanaTimSdm.upsert.id },
      data: timSdmData,
    });
  } else {
    await prisma.timKerja.create({
      data: { id: rencanaTimSdm.upsert.id, ...timSdmData },
    });
  }
  console.log("  ✓ tim_sdm: 1");

  // 8e. Katalog jabatan penugasan — idempotent by kode (partial unique).
  const jabatanPenugasanRows = load<JabatanPenugasanRow[]>("jabatan-penugasan.json");
  for (const row of jabatanPenugasanRows) {
    const existing = await prisma.jabatanPenugasan.findFirst({
      where: { kode: row.kode, deletedAt: null },
    });
    if (existing) {
      await prisma.jabatanPenugasan.update({
        where: { id: existing.id },
        data: { nama: row.nama, sortOrder: row.sortOrder ?? 65535 },
      });
    } else {
      await prisma.jabatanPenugasan.create({
        data: {
          id: stableUuid("jabatan-penugasan", row.kode),
          kode: row.kode,
          nama: row.nama,
          sortOrder: row.sortOrder ?? 65535,
        },
      });
    }
  }
  console.log(`  ✓ jabatan_penugasan: ${jabatanPenugasanRows.length}`);

  const slotTimOrganik = petakanSlotTimOrganik(
    rencanaTimSdm.timUntukSlot,
    await prisma.jabatanPenugasan.findMany({
      where: { kode: { in: ["KETUA", "ANGGOTA"] }, deletedAt: null },
      select: { id: true, kode: true },
    }),
  );
  await prisma.timJabatanPenugasan.createMany({
    data: slotTimOrganik,
    skipDuplicates: true,
  });
  console.log(`  ✓ slot tim_organik: ${slotTimOrganik.length}`);

  if (shouldSeedDemoData()) {
    // 9. Data demo lintas modul: profil SDM, dokumen, penugasan, PAK, Mutasi/TB.
    await seedDemoData(admin.id);

    // 10. Akun uji seragam, sebagian ditautkan ke pegawai demo.
    await seedAkunUji();
  } else {
    console.log("  ~ demo data skipped (SEED_DEMO_DATA=false)");
  }

  console.log("\nSeed selesai.");
  console.log(
    `Login admin    : ${adminEmail} / ${process.env.SEED_ADMIN_PASSWORD ? "<from SEED_ADMIN_PASSWORD>" : adminPassword}`,
  );
  if (shouldSeedDemoData()) {
    console.log(`Akun uji       : ${AKUN_UJI.map((a) => a.email).join(", ")} / ${TEST_PASSWORD}`);
  }
  console.log("Opsional       : `npm run db:import` untuk impor roster pegawai produksi.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
