import type { PrismaClient, Prisma } from "@/generated/prisma/client";
import {
  buildAbkImportPlan,
  type AbkDatabaseSnapshot,
  type AbkImportPlan,
} from "@/core/use-cases/abk/import-build-plan";
import type { MatchedAbkWorkbook } from "@/core/use-cases/abk/import-types";

const DEMO_NIPS = [
  "198001012006041001",
  "199203152014102001",
  "199508172019021002",
];

function targetNips(fixture: MatchedAbkWorkbook): string[] {
  return [
    ...new Set(
      fixture.satker.flatMap((satker) =>
        [...satker.jabatan, ...satker.diLuarFormasi].flatMap((position) =>
          position.definitif.flatMap((person) =>
            person.nip && ["EXACT", "OVERRIDE", "SATKER_CONFLICT"].includes(person.matchStatus)
              ? [person.nip]
              : []
          )
        )
      )
    ),
  ];
}

export async function readAbkDatabaseSnapshot(
  prisma: PrismaClient,
  fixture: MatchedAbkWorkbook
): Promise<AbkDatabaseSnapshot> {
  const kodeBps = fixture.satker.map((row) => row.kodeBps);
  const [units, jenjang, employees, demoEmployees] = await Promise.all([
    prisma.unitKerja.findMany({
      where: { kodeBps: { in: kodeBps }, deletedAt: null },
      select: { id: true, kodeBps: true },
    }),
    prisma.jenjangJabatan.findMany({ select: { id: true, nama: true } }),
    prisma.pegawai.findMany({
      where: { nip: { in: targetNips(fixture) }, deletedAt: null },
      select: {
        id: true,
        nip: true,
        unitKerjaId: true,
        status: true,
        tmtJabatan: true,
        deletedAt: true,
      },
    }),
    prisma.pegawai.findMany({
      where: {
        deletedAt: null,
        OR: [
          { nip: { in: DEMO_NIPS } },
          { email: { endsWith: "@menara.dev", mode: "insensitive" } },
        ],
      },
      select: { nip: true, email: true },
    }),
  ]);
  const unitIds = units.map((row) => row.id);
  const [formasiRows, jabatan, alias] = await Promise.all([
    prisma.formasiJabatan.findMany({
      where: { satkerId: { in: unitIds } },
      select: {
        id: true,
        satkerId: true,
        jabatanId: true,
        jabatan: { select: { nama: true } },
        deletedAt: true,
      },
    }),
    prisma.jabatan.findMany({
      select: { id: true, nama: true, jenjangJabatanId: true },
    }),
    prisma.jabatanAlias.findMany({ select: { alias: true, jabatanId: true } }),
  ]);
  const formasi = formasiRows.map((row) => ({
    id: row.id,
    satkerId: row.satkerId,
    jabatanId: row.jabatanId,
    namaJabatan: row.jabatan.nama,
    deletedAt: row.deletedAt,
  }));
  const formasiIds = formasi.map((row) => row.id);
  const employeeIds = employees.map((row) => row.id);
  const [kebutuhan, assignments] = await Promise.all([
    prisma.kebutuhanPegawai.findMany({
      where: { formasiJabatanId: { in: formasiIds } },
      select: {
        id: true,
        formasiJabatanId: true,
        tahun: true,
        kebutuhan: true,
      },
    }),
    prisma.penugasanJabatan.findMany({
      where: { pegawaiId: { in: employeeIds } },
      select: {
        id: true,
        formasiJabatanId: true,
        pegawaiId: true,
        tglSelesai: true,
      },
    }),
  ]);
  const kebutuhanDetails = await prisma.kebutuhanPegawaiDetail.findMany({
    where: { kebutuhanPegawaiId: { in: kebutuhan.map((row) => row.id) } },
    select: {
      id: true,
      kebutuhanPegawaiId: true,
      jenjangJabatanId: true,
      jumlah: true,
    },
  });

  return {
    units,
    jenjang,
    employees,
    formasi,
    jabatan,
    alias,
    kebutuhan,
    kebutuhanDetails,
    assignments,
    demoEmployees,
  };
}

export async function planAbkDatabaseImport(
  prisma: PrismaClient,
  fixture: MatchedAbkWorkbook
): Promise<AbkImportPlan> {
  return buildAbkImportPlan(
    fixture,
    await readAbkDatabaseSnapshot(prisma, fixture)
  );
}

export async function applyAbkDatabaseImport(
  prisma: PrismaClient,
  plan: AbkImportPlan,
  beforeApply?: (tx: Prisma.TransactionClient) => Promise<void>
): Promise<void> {
  if (plan.blockers.length > 0) {
    throw new Error(
      `Impor ABK dibatalkan karena ${plan.blockers.length} blocker:\n${plan.blockers.join("\n")}`
    );
  }

  await prisma.$transaction(async (tx) => {
    await beforeApply?.(tx);
    for (const data of plan.conflictObservations) {
      await tx.abkConflictObservation.upsert({
        where: {
          pegawaiId_satkerSumberId_namaJabatanSumber: {
            pegawaiId: data.pegawaiId,
            satkerSumberId: data.satkerSumberId,
            namaJabatanSumber: data.namaJabatanSumber,
          },
        },
        create: data,
        update: {},
      });
    }
    for (const data of plan.formasiCreates) {
      await tx.formasiJabatan.create({ data });
    }
    for (const data of plan.formasiUpdates) {
      const { id, ...update } = data;
      await tx.formasiJabatan.update({ where: { id }, data: update });
    }
    for (const data of plan.kebutuhanUpserts) {
      const values = {
        formasiJabatanId: data.formasiJabatanId,
        tahun: data.tahun,
        kebutuhan: data.kebutuhan,
      };
      await tx.kebutuhanPegawai.upsert({
        where: {
          formasiJabatanId_tahun: {
            formasiJabatanId: values.formasiJabatanId,
            tahun: values.tahun,
          },
        },
        create: { id: data.id, ...values },
        update: {
          kebutuhan: values.kebutuhan,
        },
      });
    }
    for (const data of plan.kebutuhanDetailUpserts) {
      const { id, ...values } = data;
      await tx.kebutuhanPegawaiDetail.upsert({
        where: {
          kebutuhanPegawaiId_jenjangJabatanId: {
            kebutuhanPegawaiId: values.kebutuhanPegawaiId,
            jenjangJabatanId: values.jenjangJabatanId,
          },
        },
        create: { id, ...values },
        update: { jumlah: values.jumlah },
      });
    }
    if (plan.kebutuhanDetailDeletes.length > 0) {
      await tx.kebutuhanPegawaiDetail.deleteMany({
        where: { id: { in: plan.kebutuhanDetailDeletes } },
      });
    }
    for (const data of plan.assignmentCreates) {
      await tx.penugasanJabatan.create({ data });
    }
  });
}
