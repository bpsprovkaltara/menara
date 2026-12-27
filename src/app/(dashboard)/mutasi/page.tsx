import Link from "next/link";
import { UserPlus } from "lucide-react";
import {
  RankingBaris,
  type RankingKelayakanResult,
} from "@/core/use-cases/kelayakan/RankingKelayakan";
import {
  resolveRankingKelayakanUseCase,
  resolveListPeriodePenilaianUseCase,
} from "@/application/composition/kelayakan";
import { ModulPoin } from "@/generated/prisma/enums";
import { BulkRescoreButtons } from "./bulk-rescore-buttons";
import { requirePageRole } from "@/shared/lib/authz";
import { HR_READ_ROLES } from "@/shared/lib/roles";
import { resolveListRekomendasiKepalaUseCase } from "@/application/composition/rekomendasi";
import { cn } from "@/presentation/lib/utils";
import { EmptyState } from "@/presentation/components/patterns/empty-state";
import { StatusBadge } from "@/presentation/components/ui/status-badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/presentation/components/ui/table";
import { SectionCard } from "@/presentation/components/patterns/section-card";
import {
  DataTableCard,
} from "@/presentation/components/patterns/data-table-card";
import { FilterChips } from "@/presentation/components/patterns/filter-chips";
import { ListToolbar } from "@/presentation/components/patterns/list-toolbar";
import { InsightBand } from "@/presentation/components/app/insight-band";
import { TableEmpty } from "@/presentation/components/ui/table-empty";
import { MODUL_OPTIONS, type Modul } from "./modul-options";
import { TopSkorChart } from "./top-skor-chart";

import {
  buildPageHref,
  getPageSlice,
  parsePageParam,
} from "@/shared/utils/pagination";
import { unwrap } from "@/interface-adapters/http/unwrap";
import { AppTablePagination, AppLinkButton, renderNavLink } from "@/presentation/lib/ds-link";

const PAGE_SIZE = 20;

/** Warna lencana podium: emas, navy, terakota — tanpa emoji medali. */
const LENCANA_PODIUM = [
  "bg-brand-accent text-brand-accent-fg",
  "bg-brand-primary text-[hsl(var(--primary-foreground))]",
  "bg-[hsl(var(--warm-800))] text-[hsl(var(--warm-fg))]",
];

/**
 * Podium top-3 di slot `aside` InsightBand. Tiap baris membawa batang tipis
 * skor relatif terhadap peringkat 1, jadi jarak antarpemenang terbaca tanpa
 * membuka grafik di bawahnya.
 */
function Podium({ baris }: { baris: RankingBaris[] }) {
  const top3 = baris.slice(0, 3);
  if (top3.length === 0) return null;
  const tertinggi = Math.max(1, top3[0]?.totalPoin ?? 0);

  return (
    <ol className="flex w-full flex-col gap-2 sm:w-80" aria-label="Tiga skor tertinggi">
      {top3.map((b, i) => (
        <li
          key={b.pegawaiId}
          className={cn(
            "rounded-xl border px-3 py-2.5",
            i === 0
              ? "border-brand-accent/40 bg-brand-accent/10"
              : "border-transparent bg-surface-sunken"
          )}
        >
          <div className="flex items-center gap-3">
            <span
              className={cn(
                "flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold tabular-nums",
                LENCANA_PODIUM[i]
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
            <span className="ml-auto shrink-0 font-display text-lg font-semibold tabular-nums text-content-primary">
              {b.totalPoin}
            </span>
          </div>
          <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-[hsl(var(--surface-raised))]" aria-hidden>
            <div
              className={cn("h-full rounded-full", i === 0 ? "bg-brand-accent" : "bg-brand-primary/70")}
              style={{ width: `${Math.max(4, (b.totalPoin / tertinggi) * 100)}%` }}
            />
          </div>
        </li>
      ))}
    </ol>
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
        <AppTablePagination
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
  await requirePageRole(HR_READ_ROLES);
  const sp = await searchParams;

  const periodes = unwrap(await resolveListPeriodePenilaianUseCase().execute());

  if (periodes.length === 0) {
    return (
      <div className="space-y-6">
        <h1 className="sr-only">Mutasi &amp; Tugas Belajar</h1>
        <SectionCard>
          <EmptyState
            illustration="empty"
            title="Belum ada penilaian kelayakan"
            description="Isi profil pengembangan pegawai lalu hitung skor mutasi atau tugas belajar untuk melihat peringkat kelayakan."
            compact
          />
          <div className="flex justify-center pb-2">
            <AppLinkButton size="sm"
              href="/mutasi/pegawai"
              iconLeft={<UserPlus className="h-4 w-4" />}
            >
              Isi Profil Pegawai
            </AppLinkButton>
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
  const rank = await resolveRankingKelayakanUseCase()
    .execute(modulPoin, periode)
    .then(unwrap);
  const rekomendasi = unwrap(
    await resolveListRekomendasiKepalaUseCase().execute({
      periode,
      modul: modulPoin,
    })
  );
  const direkomendasikanIds = new Set(
    rekomendasi.filter((r) => r.status.status === "BERLAKU").map((r) => r.pegawaiId)
  );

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
      <h1 className="sr-only">Mutasi &amp; Tugas Belajar</h1>
      <ListToolbar
        chips={
          <div className="space-y-2">
            <FilterChips
              renderLink={renderNavLink}
              label="Modul"
              showLabel
              className="flex-nowrap"
              items={MODUL_OPTIONS.map((opt) => ({
                href: `/mutasi?periode=${encodeURIComponent(periode)}&modul=${opt.value}`,
                label: opt.label,
                active: opt.value === modul,
              }))}
            />
            <FilterChips
              renderLink={renderNavLink}
              label="Periode"
              showLabel
              className="flex-nowrap"
              items={periodes.map((p) => ({
                href: `/mutasi?periode=${encodeURIComponent(p)}&modul=${modul}`,
                label: p,
                active: p === periode,
              }))}
            />
          </div>
        }
        summary={`${totalDinilai} pegawai dinilai · skor mengikuti tabel kerja kantor (tidak diatur)`}
        actions={<BulkRescoreButtons periode={periode} modul={modul} />}
      />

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
