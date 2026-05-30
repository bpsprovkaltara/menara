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
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  KpiCard,
  PageHeader,
} from "@bpsprovkaltara/design-system";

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
    <Card>
      <CardHeader>
        <CardTitle className="text-sm">{title}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {items.length === 0 && (
          <p className="text-sm text-muted-foreground">Tidak ada data.</p>
        )}
        {items.map((i) => (
          <div key={i.kode}>
            <div className="mb-1 flex justify-between text-sm">
              <span className="text-muted-foreground">
                {labelMap?.[i.kode] ?? i.kode}
              </span>
              <span className="font-medium text-foreground">{i.jumlah}</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-primary"
                style={{ width: `${(i.jumlah / max) * 100}%` }}
              />
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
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
      <PageHeader
        title="Dashboard"
        description={`Selamat datang, ${session?.user.name ?? ""}`}
      />

      <div className="mb-6 mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <KpiCard title="Total Pegawai" value={String(stats.totalPegawai)} />
        <KpiCard title="Satuan Kerja" value={String(stats.totalSatker)} />
        <KpiCard title="Laki-laki" value={String(totalLk)} />
        <KpiCard title="Perempuan" value={String(totalPr)} />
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
