import Link from "next/link";
import { TrendingUp, CircleCheck, CircleAlert } from "lucide-react";
import { prisma } from "@/infrastructure/database/prisma/client";
import { DaftarKenaikanPangkat } from "@/core/use-cases/pak/DaftarKenaikanPangkat";
import { NAMA_BULAN } from "@/shared/utils/pak";
import { requirePageRole } from "@/shared/lib/authz";
import { AdminRole } from "@/generated/prisma/client";
import {
  Card,
  CardHeader,
  CardTitle,
  PageHeader,
  StatusBadge,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@bpsprovkaltara/design-system";
import { LinkButton } from "@/components/ui/link-button";
import { StatCard } from "@/components/ui/stat-card";
import { ListPagination } from "@/components/ui/list-pagination";
import {
  buildPageHref,
  getPageSlice,
  parsePageParam,
} from "@/shared/utils/pagination";
import { unwrap } from "@/interface-adapters/http/unwrap";

const PAGE_SIZE = 20;

export default async function PakPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  await requirePageRole([
    AdminRole.SUPER_ADMIN,
    AdminRole.HR_ADMIN,
    AdminRole.HR_VIEWER,
  ]);
  const sp = await searchParams;
  const tahunSekarang = new Date().getFullYear();
  const rawTahun = typeof sp.tahun === "string" ? Number(sp.tahun) : NaN;
  const tahun =
    Number.isInteger(rawTahun) && rawTahun >= 2000 && rawTahun <= 2100
      ? rawTahun
      : tahunSekarang;
  const page = parsePageParam(sp.page);

  const hasil = unwrap(await new DaftarKenaikanPangkat(prisma).execute(tahun));
  const pilihanTahun = [tahunSekarang - 1, tahunSekarang, tahunSekarang + 1];
  const rows = getPageSlice(hasil.baris, page, PAGE_SIZE);
  const pageHref = (target: number) =>
    buildPageHref("/kenaikan-pangkat", { ...sp, tahun: String(tahun) }, "page", target);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Kenaikan Pangkat"
        description="Proyeksi angka kredit (PAK) bulanan dan perkiraan bulan kenaikan pangkat pejabat fungsional."
        action={
          <div className="flex items-center gap-2">
            <LinkButton variant="outline" href="/kenaikan-pangkat/periode">
              Master Periode
            </LinkButton>
            <LinkButton variant="outline" href="/kenaikan-pangkat/usulan">
              Usulan KP
            </LinkButton>
            <LinkButton variant="outline" href="/kenaikan-pangkat/pegawai">
              Data per Pegawai →
            </LinkButton>
          </div>
        }
      />

      <div className="flex items-center gap-2">
        <span className="text-sm text-muted-foreground">Tahun proyeksi:</span>
        {pilihanTahun.map((t) => (
          <LinkButton
            key={t}
            variant={t === tahun ? "default" : "outline"}
            href={`/kenaikan-pangkat?tahun=${t}`}
          >
            {t}
          </LinkButton>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
        <StatCard
          title="Diproyeksikan Naik Pangkat"
          value={String(hasil.baris.length)}
          helper={`tahun ${tahun}`}
          icon={<TrendingUp />}
          accent="success"
        />
        <StatCard
          title="Pegawai Dapat Diproyeksikan"
          value={String(hasil.totalDiproyeksikan)}
          helper="data jangkar lengkap"
          icon={<CircleCheck />}
          accent="brand"
        />
        <StatCard
          title="Data Belum Lengkap"
          value={String(hasil.totalDataTidakLengkap)}
          helper="penetapan PAK / capaian AK bulanan"
          icon={<CircleAlert />}
          accent="warning"
        />
      </div>

      <Card className="overflow-x-auto rounded-2xl border-border-subtle p-0 shadow-elevation-1">
        <CardHeader>
          <CardTitle className="text-sm">
            Daftar Proyeksi Kenaikan Pangkat — {tahun}
          </CardTitle>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Pegawai yang proyeksi PAK-nya mencapai batas atas golongan dalam
            tahun berjalan.
          </p>
        </CardHeader>

        {hasil.totalDiproyeksikan === 0 ? (
          <div className="p-8 text-center">
            <p className="font-medium text-foreground">
              Belum ada data PAK yang dapat diproyeksikan.
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              Tambahkan penetapan PAK lewat{" "}
              <code className="text-foreground">POST /api/v1/penetapan-pak</code>{" "}
              dan capaian AK bulanan lewat{" "}
              <code className="text-foreground">POST /api/v1/ak-bulanan</code>.
            </p>
          </div>
        ) : hasil.baris.length === 0 ? (
          <div className="p-8 text-center text-muted-foreground">
            Tidak ada pegawai yang diproyeksikan naik pangkat pada {tahun}.
          </div>
        ) : (
          <Table className="table-polished">
            <TableHeader>
              <TableRow>
                <TableHead>Pegawai</TableHead>
                <TableHead>Jenjang</TableHead>
                <TableHead>Gol.</TableHead>
                <TableHead className="text-right">PAK Awal</TableHead>
                <TableHead className="text-right">Total AK {tahun}</TableHead>
                <TableHead className="text-right">Batas Atas</TableHead>
                <TableHead>Bulan Naik</TableHead>
                <TableHead>Periode Usulan</TableHead>
                <TableHead className="text-right">PAK Akhir</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((b) => (
                <TableRow key={b.pegawaiId}>
                  <TableCell>
                    <Link
                      href={`/pegawai/${b.pegawaiId}`}
                      className="font-medium text-primary hover:underline"
                    >
                      {b.namaLengkap}
                    </Link>
                    <div className="text-xs text-muted-foreground">{b.nip}</div>
                  </TableCell>
                  <TableCell>{b.jenjangNama ?? "-"}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {b.golonganKode ?? "-"}
                  </TableCell>
                  <TableCell className="text-right text-muted-foreground">
                    {b.nilaiPakAwal.toFixed(2)}
                  </TableCell>
                  <TableCell className="text-right text-muted-foreground">
                    {b.totalAkTahun.toFixed(3)}
                  </TableCell>
                  <TableCell className="text-right text-muted-foreground">
                    {b.batasAtas.toFixed(2)}
                  </TableCell>
                  <TableCell>
                    <StatusBadge variant="approved">
                      {NAMA_BULAN[b.bulanKenaikanPangkat]}
                    </StatusBadge>
                  </TableCell>
                  <TableCell>
                    {b.periodeUsulanTerdekat ? (
                      <StatusBadge variant="secondary">
                        {NAMA_BULAN[b.periodeUsulanTerdekat.bulan]}{" "}
                        {b.periodeUsulanTerdekat.tahun}
                      </StatusBadge>
                    ) : (
                      <span className="text-xs text-muted-foreground">—</span>
                    )}
                  </TableCell>
                  <TableCell className="text-right font-medium">
                    {b.pakAkhirTahun.toFixed(2)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
        <ListPagination
          page={page}
          total={hasil.baris.length}
          pageSize={PAGE_SIZE}
          hrefForPage={pageHref}
          className="border-t px-6 py-4 flex items-center justify-between gap-3 text-sm"
        />
      </Card>
    </div>
  );
}
