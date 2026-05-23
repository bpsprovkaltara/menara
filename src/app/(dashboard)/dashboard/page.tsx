import { auth } from "@/infrastructure/auth";
import { prisma } from "@/infrastructure/database/prisma/client";
import {
  RingkasanStatistikSDM,
  type KategoriJumlah,
} from "@/core/use-cases/dashboard/RingkasanStatistikSDM";
import {
  JENIS_JABATAN_LABELS,
  JENIS_KELAMIN_LABELS,
  STATUS_KEPEGAWAIAN_LABELS,
} from "@/shared/constants";

function StatCard({ label, value }: { label: string; value: number }) {
  return (
    <div className="bg-white rounded-lg border border-gray-200 p-5">
      <p className="text-sm text-gray-500">{label}</p>
      <p className="text-3xl font-bold text-gray-900 mt-1">{value}</p>
    </div>
  );
}

function BarList({
  title,
  items,
  labelMap,
}: {
  title: string;
  items: KategoriJumlah[];
  labelMap?: Record<string, string>;
}) {
  const max = Math.max(1, ...items.map((i) => i.jumlah));
  return (
    <div className="bg-white rounded-lg border border-gray-200 p-5">
      <h2 className="text-sm font-semibold text-gray-700 mb-4">{title}</h2>
      <div className="space-y-3">
        {items.length === 0 && (
          <p className="text-sm text-gray-400">Tidak ada data.</p>
        )}
        {items.map((i) => (
          <div key={i.kode}>
            <div className="flex justify-between text-sm mb-1">
              <span className="text-gray-600">
                {labelMap?.[i.kode] ?? i.kode}
              </span>
              <span className="font-medium text-gray-900">{i.jumlah}</span>
            </div>
            <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-blue-500 rounded-full"
                style={{ width: `${(i.jumlah / max) * 100}%` }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default async function DashboardPage() {
  const session = await auth();
  const stats = await new RingkasanStatistikSDM(prisma).execute();

  const totalLk =
    stats.perJenisKelamin.find((x) => x.kode === "LK")?.jumlah ?? 0;
  const totalPr =
    stats.perJenisKelamin.find((x) => x.kode === "PR")?.jumlah ?? 0;

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
        <p className="text-gray-500 mt-1">
          Selamat datang, {session?.user.name}
        </p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard label="Total Pegawai" value={stats.totalPegawai} />
        <StatCard label="Satuan Kerja" value={stats.totalSatker} />
        <StatCard label="Laki-laki" value={totalLk} />
        <StatCard label="Perempuan" value={totalPr} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <BarList title="Pegawai per Satuan Kerja" items={stats.perSatker} />
        <BarList
          title="Status Kepegawaian"
          items={stats.perStatusKepegawaian}
          labelMap={STATUS_KEPEGAWAIAN_LABELS}
        />
        <BarList
          title="Jenis Jabatan"
          items={stats.perJenisJabatan}
          labelMap={JENIS_JABATAN_LABELS}
        />
        <BarList title="Kelompok Usia" items={stats.perKelompokUsia} />
        <BarList
          title="Jenis Kelamin"
          items={stats.perJenisKelamin}
          labelMap={JENIS_KELAMIN_LABELS}
        />
      </div>
    </div>
  );
}
