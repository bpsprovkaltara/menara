import { Users, Building2, User, UserRound } from "lucide-react";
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
import { PageHeader } from "@bpsprovkaltara/design-system";
import { StatCard } from "@/components/ui/stat-card";
import { SectionCard } from "@/components/ui/section-card";
import { unwrap } from "@/interface-adapters/http/unwrap";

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
    <SectionCard title={title} contentClassName="space-y-3.5">
      {items.length === 0 && (
        <p className="text-sm text-content-tertiary">Tidak ada data.</p>
      )}
      {items.map((i) => (
        <div key={i.kode} className="group">
          <div className="mb-1.5 flex justify-between text-sm">
            <span className="text-content-secondary">
              {labelMap?.[i.kode] ?? i.kode}
            </span>
            <span className="font-semibold tabular-nums text-content-primary">
              {i.jumlah}
            </span>
          </div>
          <div className="h-2.5 overflow-hidden rounded-full bg-surface-sunken">
            <div
              className="h-full rounded-full bg-brand-primary transition-[width] duration-500 ease-out"
              style={{ width: `${(i.jumlah / max) * 100}%` }}
            />
          </div>
        </div>
      ))}
    </SectionCard>
  );
}

export default async function DashboardPage() {
  const session = await auth();
  const stats = unwrap(await new RingkasanStatistikSDM(prisma).execute());

  const totalLk =
    stats.perJenisKelamin.find((x) => x.kode === "LK")?.jumlah ?? 0;
  const totalPr =
    stats.perJenisKelamin.find((x) => x.kode === "PR")?.jumlah ?? 0;

  return (
    <div>
      <PageHeader
        title="Dashboard"
        description={`Selamat datang, ${session?.user.name ?? ""}`}
      />

      <div className="mb-6 mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard
          title="Total Pegawai"
          value={String(stats.totalPegawai)}
          icon={<Users />}
          accent="brand"
        />
        <StatCard
          title="Satuan Kerja"
          value={String(stats.totalSatker)}
          icon={<Building2 />}
          accent="info"
        />
        <StatCard
          title="Laki-laki"
          value={String(totalLk)}
          icon={<User />}
          accent="accent"
        />
        <StatCard
          title="Perempuan"
          value={String(totalPr)}
          icon={<UserRound />}
          accent="success"
        />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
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
