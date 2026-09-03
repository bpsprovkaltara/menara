/**
 * Isi katalog `Jabatan` + `JabatanAlias`, lalu tautkan `FormasiJabatan` dan
 * `Pegawai` ke katalog itu. Default dry-run; `--apply` untuk satu transaksi.
 *
 * Idempoten: dijalankan dua kali menghasilkan keadaan yang sama. Nilai yang
 * tidak teresolusi DILAPORKAN, bukan ditebak — nama jabatan yang belum dikenal
 * adalah tanda katalog belum lengkap, dan itu keputusan manusia.
 */
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { ChangeAction, PrismaClient } from "../src/generated/prisma/client";
import { recordPegawaiChanges } from "../src/core/services/pegawai-change-log";
import {
  buildKatalogJabatanPlan,
  type KatalogJabatanPlan,
} from "../src/core/use-cases/jabatan/katalog-jabatan-plan";
import abkFixture from "../prisma/seed-data/kepka-182-abk.json";

interface CliOptions {
  apply: boolean;
}

function parseOptions(argv: string[]): CliOptions {
  const args = argv.filter((arg) => arg !== "--");
  const known = new Set(["--apply", "--dry-run"]);
  const unknown = args.filter((arg) => !known.has(arg));
  if (unknown.length > 0) {
    throw new Error(`Argumen tidak dikenal: ${unknown.join(", ")}`);
  }
  if (args.includes("--apply") && args.includes("--dry-run")) {
    throw new Error("Pilih salah satu --apply atau --dry-run.");
  }
  return { apply: args.includes("--apply") };
}

function namaKanonisDariFixture(): string[] {
  const fixture = abkFixture as { satker: Array<{ jabatan: Array<{ nama: string }> }> };
  return [
    ...new Set(
      fixture.satker.flatMap((satker) => satker.jabatan.map((row) => row.nama))
    ),
  ];
}

function printPlan(mode: "DRY-RUN" | "APPLY", plan: KatalogJabatanPlan): void {
  console.log(`\nKatalog jabatan — ${mode}`);
  console.table({
    "Jabatan baru": plan.jabatanBaru.length,
    "Rumpun diperbaiki": plan.rumpunDiperbaiki.length,
    "Alias baru": plan.aliasBaru.length,
    "Tautkan formasi": plan.formasiTautan.length,
    "Tautkan pegawai": plan.pegawaiTautan.length,
    "Formasi tak teresolusi": plan.formasiTakTeresolusi.length,
    "Pegawai tak teresolusi": plan.pegawaiTakTeresolusi.reduce(
      (total, row) => total + row.jumlah,
      0
    ),
  });

  for (const row of plan.formasiTakTeresolusi) {
    console.error(
      `BLOCKER: formasi ${row.id} "${row.namaJabatan}" tidak punya padanan katalog.`
    );
  }

  const belumAda = plan.pegawaiTakTeresolusi.filter(
    (row) => row.sebab === "BELUM_ADA_DI_KATALOG"
  );
  const bukanJabatan = plan.pegawaiTakTeresolusi.filter(
    (row) => row.sebab === "BUKAN_NAMA_JABATAN"
  );

  if (belumAda.length > 0) {
    console.log("\nNama sah tapi belum ada di katalog — tambahkan sebagai alias:");
    for (const row of belumAda) {
      console.log(`  ${String(row.jumlah).padStart(3)} × ${row.nilai}`);
    }
  }
  if (bukanJabatan.length > 0) {
    console.log(
      "\nBukan nama jabatan (keterangan kosong) — diselesaikan lewat penempatan, bukan katalog:"
    );
    for (const row of bukanJabatan) {
      console.log(`  ${String(row.jumlah).padStart(3)} × ${row.nilai}`);
    }
  }
}

async function main(): Promise<void> {
  const options = parseOptions(process.argv.slice(2));
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error("DATABASE_URL tidak diset.");
  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: databaseUrl }),
  });

  try {
    const [jenjang, jabatanTerdaftar, aliasTerdaftar, formasi, pegawai] =
      await Promise.all([
        prisma.jenjangJabatan.findMany({ select: { id: true, nama: true } }),
        prisma.jabatan.findMany({
          select: { id: true, nama: true, rumpun: true },
        }),
        prisma.jabatanAlias.findMany({ select: { alias: true } }),
        // Sesudah katalog jadi wajib, formasi tidak lagi menyimpan namanya
        // sendiri. Skrip ini tetap disimpan sebagai jalur pengisian awal dan
        // pemeriksaan ulang: ia melaporkan pegawai yang belum tertaut, dan
        // menolak apply bila ada formasi yang belum tertaut sama sekali.
        prisma.formasiJabatan.findMany({
          where: { deletedAt: null },
          select: {
            id: true,
            jabatanId: true,
            jabatan: { select: { nama: true } },
          },
        }),
        prisma.pegawai.findMany({
          where: { deletedAt: null },
          select: { id: true, jabatan: true, jabatanId: true },
        }),
      ]);

    const plan = buildKatalogJabatanPlan({
      namaKanonis: namaKanonisDariFixture(),
      jenjang,
      jabatanTerdaftar,
      aliasTerdaftar,
      formasi: formasi.map((row) => ({
        id: row.id,
        namaJabatan: row.jabatan.nama,
        jabatanId: row.jabatanId,
      })),
      pegawai,
    });

    printPlan(options.apply ? "APPLY" : "DRY-RUN", plan);

    if (!options.apply) {
      console.log("\nTidak ada perubahan database. Gunakan --apply untuk menerapkan.");
      return;
    }

    if (plan.formasiTakTeresolusi.length > 0) {
      throw new Error(
        `Dibatalkan: ${plan.formasiTakTeresolusi.length} formasi tanpa padanan katalog. ` +
          "Lengkapi katalog lebih dulu — jangan biarkan skrip mengarang barisnya."
      );
    }

    await prisma.$transaction(async (tx) => {
      for (const row of plan.rumpunDiperbaiki) {
        await tx.jabatan.update({
          where: { nama: row.nama },
          data: { rumpun: row.rumpun },
        });
      }
      for (const row of plan.jabatanBaru) {
        await tx.jabatan.upsert({
          where: { nama: row.nama },
          create: row,
          update: {
            jenisJabatan: row.jenisJabatan,
            jenjangJabatanId: row.jenjangJabatanId,
            kepalaSatker: row.kepalaSatker,
          },
        });
      }

      const idByNama = new Map(
        (await tx.jabatan.findMany({ select: { id: true, nama: true } })).map(
          (row) => [row.nama, row.id]
        )
      );
      const wajibId = (nama: string): string => {
        const id = idByNama.get(nama);
        if (!id) throw new Error(`Jabatan "${nama}" tidak ditemukan sesudah upsert.`);
        return id;
      };

      for (const row of plan.aliasBaru) {
        await tx.jabatanAlias.upsert({
          where: { alias: row.alias },
          create: {
            alias: row.alias,
            jabatanId: wajibId(row.namaJabatan),
            sumber: row.sumber,
          },
          update: {},
        });
      }

      // Dikelompokkan per jabatan supaya jadi sedikit updateMany, bukan satu
      // update per baris.
      for (const [nama, ids] of Map.groupBy(
        plan.formasiTautan,
        (row) => row.namaJabatan
      )) {
        await tx.formasiJabatan.updateMany({
          where: { id: { in: ids.map((row) => row.id) } },
          data: { jabatanId: wajibId(nama) },
        });
      }
      for (const [nama, ids] of Map.groupBy(
        plan.pegawaiTautan,
        (row) => row.namaJabatan
      )) {
        await tx.pegawai.updateMany({
          where: { id: { in: ids.map((row) => row.id) } },
          data: { jabatanId: wajibId(nama) },
        });
      }

      // Outbox. `jabatan_id` belum masuk payload sync, jadi hari ini entri ini
      // membawa isi yang sama dengan sebelumnya dan konsumen cukup melakukan
      // upsert idempoten. Tetap ditulis karena invariannya tanpa syarat:
      // begitu ada field turunan katalog yang diekspos, skrip ini akan sudah
      // berada di dalam pola yang benar alih-alih diam-diam melewatkannya.
      // Satu transaksi yang sama dengan mutasinya — itu inti polanya.
      if (plan.pegawaiTautan.length > 0) {
        const berubah = await tx.pegawai.findMany({
          where: { id: { in: plan.pegawaiTautan.map((row) => row.id) } },
          select: {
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
          },
        });
        await recordPegawaiChanges(tx, berubah, ChangeAction.UPSERT, "backfill");
      }
    });

    console.log("\nBackfill katalog jabatan selesai dalam satu transaksi.");
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
