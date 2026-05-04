import { auth } from "@/infrastructure/auth";
import { prisma } from "@/infrastructure/database/prisma/client";

async function getStats() {
  const [totalPegawai, totalUnitKerja, totalDokumen] = await Promise.all([
    prisma.pegawai.count({ where: { deletedAt: null } }),
    prisma.unitKerja.count({ where: { deletedAt: null } }),
    prisma.dokumenKepegawaian.count({ where: { deletedAt: null } }),
  ]);
  return { totalPegawai, totalUnitKerja, totalDokumen };
}

export default async function DashboardPage() {
  const session = await auth();
  const stats = await getStats();

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
        <p className="text-gray-500 mt-1">
          Selamat datang, {session?.user.name}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white rounded-lg border border-gray-200 p-5">
          <p className="text-sm text-gray-500">Total Pegawai</p>
          <p className="text-3xl font-bold text-gray-900 mt-1">
            {stats.totalPegawai}
          </p>
        </div>
        <div className="bg-white rounded-lg border border-gray-200 p-5">
          <p className="text-sm text-gray-500">Unit Kerja</p>
          <p className="text-3xl font-bold text-gray-900 mt-1">
            {stats.totalUnitKerja}
          </p>
        </div>
        <div className="bg-white rounded-lg border border-gray-200 p-5">
          <p className="text-sm text-gray-500">Dokumen Kepegawaian</p>
          <p className="text-3xl font-bold text-gray-900 mt-1">
            {stats.totalDokumen}
          </p>
        </div>
      </div>
    </div>
  );
}
