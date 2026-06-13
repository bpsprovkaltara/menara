import Link from "next/link";
import { prisma } from "@/infrastructure/database/prisma/client";
import {
  RankingKelayakan,
  type RankingKelayakanResult,
} from "@/core/use-cases/kelayakan/RankingKelayakan";
import { ModulPoin } from "@/generated/prisma/client";
import { BulkRescoreButtons } from "./bulk-rescore-buttons";
import { requirePageRole } from "@/shared/lib/authz";
import { AdminRole } from "@/generated/prisma/client";
import {
  Card,
  CardContent,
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
    <Card className="overflow-x-auto rounded-2xl border-border-subtle p-0 shadow-elevation-1">
      <CardHeader>
        <CardTitle className="text-sm">{judul}</CardTitle>
        <p className="mt-0.5 text-xs text-muted-foreground">{keterangan}</p>
      </CardHeader>
      {hasil.baris.length === 0 ? (
        <div className="p-8 text-center text-muted-foreground">
          Belum ada penilaian untuk periode ini.
        </div>
      ) : (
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
      )}
      <ListPagination
        page={page}
        total={hasil.baris.length}
        pageSize={PAGE_SIZE}
        hrefForPage={hrefForPage}
        className="border-t px-6 py-4 flex items-center justify-between gap-3 text-sm"
      />
    </Card>
  );
}

export default async function MutasiPage({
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
        <Card>
          <CardContent className="p-8 text-center">
            <p className="font-medium text-foreground">Belum ada penilaian.</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Isi profil pengembangan lewat{" "}
              <code className="text-foreground">
                POST /api/v1/profil-pengembangan
              </code>{" "}
              lalu hitung skor lewat{" "}
              <code className="text-foreground">
                POST /api/v1/penilaian-mutasi
              </code>{" "}
              atau{" "}
              <code className="text-foreground">
                POST /api/v1/penilaian-tugas-belajar
              </code>
              .
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const periode =
    typeof sp.periode === "string" && periodes.includes(sp.periode)
      ? sp.periode
      : periodes[0];
  const mutasiPage = parsePageParam(sp.mutasiPage);
  const tbPage = parsePageParam(sp.tbPage);

  const [rankMutasi, rankTb] = await Promise.all([
    new RankingKelayakan(prisma).execute(ModulPoin.MUTASI, periode).then(unwrap),
    new RankingKelayakan(prisma).execute(ModulPoin.TBIB, periode).then(unwrap),
  ]);
  const pageHref = (pageParam: string, target: number) =>
    buildPageHref(
      "/mutasi",
      {
        periode,
        mutasiPage: String(mutasiPage),
        tbPage: String(tbPage),
      },
      pageParam,
      target
    );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Mutasi & Tugas Belajar"
        description="Peringkat kelayakan mutasi dan tugas belajar berbasis Perban 4/2022."
        action={
          <LinkButton variant="outline" href="/mutasi/pegawai">Profil per Pegawai →</LinkButton>
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm text-muted-foreground">Periode:</span>
        {periodes.map((p) => (
          <LinkButton
            key={p}
            variant={p === periode ? "default" : "outline"}
            href={`/mutasi?periode=${encodeURIComponent(p)}`}
          >
            {p}
          </LinkButton>
        ))}
      </div>

      <BulkRescoreButtons periode={periode} />

      <RankingTable
        judul={`Peringkat Kelayakan Mutasi — ${periode}`}
        keterangan="Skor dari masa kerja + situasi pasangan & orang tua."
        hasil={rankMutasi}
        page={mutasiPage}
        hrefForPage={(target) => pageHref("mutasiPage", target)}
      />
      <RankingTable
        judul={`Peringkat Kelayakan Tugas Belajar — ${periode}`}
        keterangan="Skor dari pengalaman ketua tim, pengelola anggaran, agen perubahan & IST."
        hasil={rankTb}
        page={tbPage}
        hrefForPage={(target) => pageHref("tbPage", target)}
      />
    </div>
  );
}
