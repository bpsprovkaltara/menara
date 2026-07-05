import Link from "next/link";
import { Users, Trophy, TrendingUp, CalendarRange } from "lucide-react";
import { prisma } from "@/infrastructure/database/prisma/client";
import {
  RankingKelayakan,
  type RankingKelayakanResult,
} from "@/core/use-cases/kelayakan/RankingKelayakan";
import { ModulPoin } from "@/generated/prisma/client";
import { BulkRescoreButtons } from "./bulk-rescore-buttons";
import { requirePageRole } from "@/shared/lib/authz";
import { AppRole } from "@/generated/prisma/client";
import {
  EmptyState,
  StatusBadge,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@bpsprovkaltara/design-system";
import { PageHeader } from "@/components/ui/page-header";
import { LinkButton } from "@/components/ui/link-button";
import { SectionCard } from "@/components/ui/section-card";
import { StatCard } from "@/components/ui/stat-card";
import { TableEmpty } from "@/components/ui/table-empty";
import { PeriodeChips } from "./periode-chips";
import { ModulTabs, type Modul } from "./modul-tabs";
import { ListPagination } from "@/components/ui/list-pagination";
import {
  buildPageHref,
  getPageSlice,
  parsePageParam,
} from "@/shared/utils/pagination";
import { unwrap } from "@/interface-adapters/http/unwrap";

const PAGE_SIZE = 20;

function RankingTable({
  judul,
  keterangan,
  hasil,
  page,
  hrefForPage,
}: {
  judul: string;
  keterangan: string;
  hasil: RankingKelayakanResult;
  page: number;
  hrefForPage: (page: number) => string;
}) {
  const rows = getPageSlice(hasil.baris, page, PAGE_SIZE);

  return (
    <SectionCard title={judul} description={keterangan} noPadding>
      <div className="overflow-x-auto">
      <Table className="table-polished">
          <TableHeader>
            <TableRow>
              <TableHead className="w-12">#</TableHead>
              <TableHead>Pegawai</TableHead>
              <TableHead>Unit Kerja</TableHead>
              <TableHead>Keterangan</TableHead>
              <TableHead className="text-right">Total Poin</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {hasil.baris.length === 0 && (
              <TableEmpty
                colSpan={5}
                title="Belum ada penilaian untuk periode ini"
                description="Hitung ulang skor atau pilih periode lain."
              />
            )}
            {rows.map((b) => (
              <TableRow key={b.pegawaiId}>
                <TableCell className="font-medium text-muted-foreground">
                  {b.rank}
                </TableCell>
                <TableCell>
                  <Link
                    href={`/pegawai/${b.pegawaiId}`}
                    className="font-medium text-primary hover:underline"
                  >
                    {b.namaLengkap}
                  </Link>
                  <div className="text-xs text-muted-foreground">
                    {b.jabatan}
                  </div>
                </TableCell>
                <TableCell className="text-muted-foreground">
                  {b.unitKerja}
                </TableCell>
                <TableCell className="text-muted-foreground">
                  {b.keterangan ?? "-"}
                </TableCell>
                <TableCell className="text-right">
                  <StatusBadge variant="secondary">{b.totalPoin}</StatusBadge>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
      </Table>
      </div>
      <ListPagination
        page={page}
        total={hasil.baris.length}
        pageSize={PAGE_SIZE}
        hrefForPage={hrefForPage}
        className="border-t px-6 py-4 flex items-center justify-between gap-3 text-sm"
      />
    </SectionCard>
  );
}

export default async function MutasiPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  await requirePageRole([
    AppRole.SUPER_ADMIN,
    AppRole.ADMIN,
  ]);
  const sp = await searchParams;

  const [pm, ptb] = await Promise.all([
    prisma.penilaianMutasi.findMany({
      distinct: ["periode"],
      select: { periode: true },
    }),
    prisma.penilaianTugasBelajar.findMany({
      distinct: ["periode"],
      select: { periode: true },
    }),
  ]);
  const periodes = [...new Set([...pm, ...ptb].map((x) => x.periode))].sort(
    (a, b) => b.localeCompare(a)
  );

  if (periodes.length === 0) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Mutasi & Tugas Belajar"
          description="Peringkat kelayakan mutasi dan tugas belajar berbasis Perban 4/2022."
        />
        <SectionCard>
          <EmptyState
            illustration="empty"
            title="Belum ada penilaian kelayakan"
            description="Isi profil pengembangan pegawai lalu hitung skor mutasi atau tugas belajar untuk melihat peringkat kelayakan."
            compact
          />
          <div className="flex justify-center pb-2">
            <LinkButton href="/mutasi/pegawai">Isi Profil Pegawai</LinkButton>
          </div>
        </SectionCard>
      </div>
    );
  }

  const periode =
    typeof sp.periode === "string" && periodes.includes(sp.periode)
      ? sp.periode
      : periodes[0];
  const modul: Modul =
    typeof sp.modul === "string" && sp.modul === "tugas-belajar"
      ? "tugas-belajar"
      : "mutasi";
  const page = parsePageParam(sp.page);

  const rank = await new RankingKelayakan(prisma)
    .execute(modul === "mutasi" ? ModulPoin.MUTASI : ModulPoin.TBIB, periode)
    .then(unwrap);

  const pageHref = (target: number) =>
    buildPageHref(
      "/mutasi",
      { periode, modul, page: String(page) },
      "page",
      target
    );

  const totalDinilai = rank.baris.length;
  const teratas = rank.baris[0];
  const rataRata =
    totalDinilai > 0
      ? Math.round(
          (rank.baris.reduce((sum, b) => sum + b.totalPoin, 0) / totalDinilai) *
            10
        ) / 10
      : 0;

  const judul =
    modul === "mutasi"
      ? `Peringkat Kelayakan Mutasi — ${periode}`
      : `Peringkat Kelayakan Tugas Belajar — ${periode}`;
  const keterangan =
    modul === "mutasi"
      ? "Skor dari masa kerja + situasi pasangan & orang tua."
      : "Skor dari pengalaman ketua tim, pengelola anggaran, agen perubahan & IST.";

  return (
    <div className="space-y-6">
      <PageHeader
        title="Mutasi & Tugas Belajar"
        description="Peringkat kelayakan mutasi dan tugas belajar berbasis Perban 4/2022."
        action={
          <LinkButton variant="outline" href="/mutasi/pegawai">Profil per Pegawai →</LinkButton>
        }
      />

      <ModulTabs periode={periode} modulAktif={modul} />

      <PeriodeChips periodes={periodes} periodeAktif={periode} modul={modul} />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard
          title="Pegawai Dinilai"
          value={String(totalDinilai)}
          icon={<Users />}
          accent="brand"
        />
        <StatCard
          title="Skor Tertinggi"
          value={teratas ? String(teratas.totalPoin) : "-"}
          helper={teratas?.namaLengkap}
          icon={<Trophy />}
          accent="success"
        />
        <StatCard
          title="Rata-rata Poin"
          value={String(rataRata)}
          icon={<TrendingUp />}
          accent="info"
        />
        <StatCard
          title="Periode Aktif"
          value={periode}
          helper={`${periodes.length} periode tersedia`}
          icon={<CalendarRange />}
          accent="warning"
        />
      </div>

      <BulkRescoreButtons periode={periode} modul={modul} />

      <RankingTable
        judul={judul}
        keterangan={keterangan}
        hasil={rank}
        page={page}
        hrefForPage={pageHref}
      />
    </div>
  );
}
