import Link from "next/link";
import { UserPlus } from "lucide-react";
import { prisma } from "@/infrastructure/database/prisma/client";
import {
  RankingKelayakan,
  type RankingBaris,
  type RankingKelayakanResult,
} from "@/core/use-cases/kelayakan/RankingKelayakan";
import { ModulPoin } from "@/generated/prisma/client";
import { BulkRescoreButtons } from "./bulk-rescore-buttons";
import { requirePageRole } from "@/shared/lib/authz";
import { AppRole } from "@/generated/prisma/client";
import { resolveListRekomendasiKepalaUseCase } from "@/application/composition/rekomendasi";
import {
  cn,
  EmptyState,
  StatusBadge,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@bpsprovkaltara/design-system";
import { PageHeader } from "@bpsprovkaltara/design-system";
import { LinkButton } from "@bpsprovkaltara/design-system";
import { SectionCard } from "@/components/ui/section-card";
import { DataTableCard } from "@/components/ui/data-table-card";
import { FilterChips } from "@/components/ui/filter-chips";
import { InsightBand } from "@/components/ui/insight-band";
import { TableEmpty } from "@bpsprovkaltara/design-system";
import { MODUL_OPTIONS, type Modul } from "./modul-options";
import { TopSkorChart } from "./top-skor-chart";
import { TablePagination } from "@bpsprovkaltara/design-system";
import {
  buildPageHref,
  getPageSlice,
  parsePageParam,
} from "@/shared/utils/pagination";
import { unwrap } from "@/interface-adapters/http/unwrap";

const PAGE_SIZE = 20;

/** Podium top-3 — tint navy/amber di surface terang, slot `aside` InsightBand. */
function Podium({ baris }: { baris: RankingBaris[] }) {
  const top3 = baris.slice(0, 3);
  if (top3.length === 0) return null;

  return (
    <div className="flex w-full flex-col gap-2 sm:w-80">
      {top3.map((b) => (
        <div
          key={b.pegawaiId}
          className="flex items-center gap-3 rounded-xl bg-surface-sunken px-3 py-2"
        >
          <span
            className={cn(
              "flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold",
              b.rank === 1
                ? "bg-brand-accent text-brand-accent-fg"
                : "bg-brand-primary/10 text-brand-primary"
            )}
          >
            {b.rank}
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-content-primary">
              {b.namaLengkap}
            </p>
            <p className="truncate text-xs text-content-tertiary">
              {b.unitKerja}
            </p>
          </div>
          <span className="ml-auto shrink-0 tabular-nums text-sm font-semibold text-content-primary">
            {b.totalPoin}
          </span>
        </div>
      ))}
    </div>
  );
}

function RankingTable({
  judul,
  keterangan,
  hasil,
  page,
  hrefForPage,
  direkomendasikanIds,
}: {
  judul: string;
  keterangan: string;
  hasil: RankingKelayakanResult;
  page: number;
  hrefForPage: (page: number) => string;
  direkomendasikanIds: Set<string>;
}) {
  const rows = getPageSlice(hasil.baris, page, PAGE_SIZE);

  return (
    <DataTableCard
      title={judul}
      description={keterangan}
      footer={
        <TablePagination
          hideWhenSinglePage
          page={page}
          total={hasil.baris.length}
          pageSize={PAGE_SIZE}
          hrefForPage={hrefForPage}
        />
      }
    >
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
                <div className="flex items-center gap-2">
                  <Link
                    href={`/pegawai/${b.pegawaiId}`}
                    className="font-medium text-primary hover:underline"
                  >
                    {b.namaLengkap}
                  </Link>
                  {direkomendasikanIds.has(b.pegawaiId) && (
                    <StatusBadge variant="approved">
                      Direkomendasikan
                    </StatusBadge>
                  )}
                </div>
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
    </DataTableCard>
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
          titleClassName="font-display"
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
            <LinkButton size="sm"
              href="/mutasi/pegawai"
              iconLeft={<UserPlus className="h-4 w-4" />}
            >
              Isi Profil Pegawai
            </LinkButton>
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

  const modulPoin = modul === "mutasi" ? ModulPoin.MUTASI : ModulPoin.TBIB;
  const rank = await new RankingKelayakan(prisma)
    .execute(modulPoin, periode)
    .then(unwrap);
  const rekomendasi = unwrap(
    await resolveListRekomendasiKepalaUseCase().execute({
      periode,
      modul: modulPoin,
    })
  );
  const direkomendasikanIds = new Set(rekomendasi.map((r) => r.pegawaiId));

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
      <div className="space-y-3">
        <PageHeader
          titleClassName="font-display"
          title="Mutasi & Tugas Belajar"
          description="Peringkat kelayakan mutasi dan tugas belajar berbasis Perban 4/2022."
        />

        <FilterChips
          label="Modul"
          showLabel
          items={MODUL_OPTIONS.map((opt) => ({
            href: `/mutasi?periode=${encodeURIComponent(periode)}&modul=${opt.value}`,
            label: opt.label,
            active: opt.value === modul,
          }))}
        />

        <FilterChips
          label="Periode"
          showLabel
          items={periodes.map((p) => ({
            href: `/mutasi?periode=${encodeURIComponent(p)}&modul=${modul}`,
            label: p,
            active: p === periode,
          }))}
        />
      </div>

      <InsightBand
        kicker={`${modul === "mutasi" ? "MUTASI" : "TUGAS BELAJAR"} — PERIODE ${periode}`}
        value={teratas ? teratas.totalPoin : 0}
        headline={
          teratas ? (
            <>
              Skor tertinggi: <strong>{teratas.namaLengkap}</strong> (
              {teratas.jabatan})
            </>
          ) : (
            "Belum ada penilaian untuk periode ini."
          )
        }
        chips={[
          { label: "Pegawai Dinilai", value: totalDinilai },
          { label: "Rata-rata Poin", value: rataRata },
          { label: "Periode Aktif", value: periode },
        ]}
        aside={<Podium baris={rank.baris} />}
      />

      <BulkRescoreButtons periode={periode} modul={modul} />

      {rank.baris.length >= 2 && (
        <SectionCard
          title={`Top 10 Skor — ${periode}`}
          description="Distribusi skor kelayakan tertinggi, garis putus-putus menandai rata-rata."
        >
          <TopSkorChart baris={rank.baris} rataRata={rataRata} />
        </SectionCard>
      )}

      <RankingTable
        judul={judul}
        keterangan={keterangan}
        hasil={rank}
        page={page}
        hrefForPage={pageHref}
        direkomendasikanIds={direkomendasikanIds}
      />
    </div>
  );
}
