import Link from "next/link";
import {
  CheckCheck,
  FileWarning,
  GraduationCap,
  Send,
  SearchX,
} from "lucide-react";
import {
  resolveDaftarKenaikanPangkatUseCase,
  resolveRingkasanKenaikanPangkatUseCase,
} from "@/application/composition/pak";
import { NAMA_BULAN } from "@/shared/utils/pak";
import { requirePageRole } from "@/shared/lib/authz";
import { HR_READ_ROLES } from "@/shared/lib/roles";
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
import { KpiCard } from "@/presentation/components/ui/kpi-card";
import { InsightBand } from "@/presentation/components/app/insight-band";
import { FilterChips } from "@/presentation/components/patterns/filter-chips";
import { ListToolbar } from "@/presentation/components/patterns/list-toolbar";
import { WorkbookImportDialog } from "@/presentation/components/import/workbook-import-dialog";
import { KpPipeline } from "./kp-pipeline";
import { DistribusiBulanChart } from "./distribusi-bulan-chart";
import { KalenderKenaikan } from "./kalender-kenaikan";
import { KomposisiJenjang } from "./komposisi-jenjang";

import { TableEmpty } from "@/presentation/components/ui/table-empty";
import {
  buildPageHref,
  getPageSlice,
  parsePageParam,
} from "@/shared/utils/pagination";
import { unwrap } from "@/interface-adapters/http/unwrap";
import { TermAbbr } from "@/presentation/components/app/term-abbr";
import { AppTablePagination, renderNavLink } from "@/presentation/lib/ds-link";

const PAGE_SIZE = 20;

export default async function PakPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  await requirePageRole(HR_READ_ROLES);
  const sp = await searchParams;
  const tahunSekarang = new Date().getFullYear();
  const rawTahun = typeof sp.tahun === "string" ? Number(sp.tahun) : NaN;
  const tahun =
    Number.isInteger(rawTahun) && rawTahun >= 2000 && rawTahun <= 2100
      ? rawTahun
      : tahunSekarang;
  const page = parsePageParam(sp.page);

  // ponytail: dua findMany JF-pegawai paralel — acceptable at hundreds of rows.
  // Gabungkan jadi satu use-case jika profiling menunjukkan bottleneck nyata.
  const [hasil, ringkasan] = await Promise.all([
    resolveDaftarKenaikanPangkatUseCase().execute(tahun).then(unwrap),
    resolveRingkasanKenaikanPangkatUseCase().execute(tahun).then(unwrap),
  ]);
  const pilihanTahun = [tahunSekarang - 1, tahunSekarang, tahunSekarang + 1];
  const rows = getPageSlice(hasil.baris, page, PAGE_SIZE);
  const pageHref = (target: number) =>
    buildPageHref("/kenaikan-pangkat", { ...sp, tahun: String(tahun) }, "page", target);

  const distribusiBulan = hasil.baris.reduce(
    (acc, b) => {
      if (b.bulanKenaikanPangkat !== null) {
        acc[b.bulanKenaikanPangkat - 1]++;
      }
      return acc;
    },
    Array(12).fill(0) as number[]
  );

  return (
    <div className="space-y-6">
      <h1 className="sr-only">Kenaikan Pangkat</h1>
      <ListToolbar
        chips={
          <FilterChips
            renderLink={renderNavLink}
            label="Tahun proyeksi"
            showLabel
            className="flex-nowrap"
            items={pilihanTahun.map((t) => ({
              href: `/kenaikan-pangkat?tahun=${t}`,
              label: String(t),
              active: t === tahun,
            }))}
          />
        }
        summary={`Proyeksi PAK ${tahun} · ${hasil.baris.length} pegawai diproyeksikan naik pangkat`}
        actions={
          <WorkbookImportDialog
            kind="PAK"
            title="Import PAK"
            description="Upload workbook Proyeksi PAK untuk preview anchor, referensi, dan konflik sebelum diterapkan."
            previewEndpoint="/api/v1/import/pak/preview"
            applyEndpoint="/api/v1/import/pak/apply"
          />
        }
      />

      <InsightBand
        kicker={`Kenaikan pangkat · ${tahun}`}
        value={hasil.baris.length}
        headline={`diproyeksikan naik pangkat pada ${tahun}; ${ringkasan.siapUsul} siap diusulkan sekarang.`}
        chips={[
          { label: "Memenuhi AK", value: ringkasan.memenuhiAk },
          { label: "Layak ≤ 3 Bln", value: ringkasan.layak3Bulan },
          { label: "Layak 4–6 Bln", value: ringkasan.layak6Bulan },
          { label: "Data Belum Lengkap", value: ringkasan.dataTidakLengkap },
        ]}
        aside={<KalenderKenaikan counts={distribusiBulan} tahun={tahun} />}
      />

      <div className="grid gap-4 lg:grid-cols-2">
        <SectionCard
          title="Tahapan"
          description="Alur JF menuju usulan kenaikan pangkat."
        >
          <KpPipeline ringkasan={ringkasan} />
        </SectionCard>
        {/* Kartu tetap tampil walau kosong supaya dua kolom seimbang dan
            pembaca tahu grafik ini ada untuk tahun lain. */}
        <SectionCard
          title="Distribusi Bulan Kenaikan Pangkat"
          description={`Jumlah pegawai per bulan proyeksi — tahun ${tahun}.`}
        >
          {distribusiBulan.some((n) => n > 0) ? (
            <>
              <DistribusiBulanChart counts={distribusiBulan} tahun={tahun} />
              <KomposisiJenjang baris={hasil.baris} />
            </>
          ) : (
            <div className="flex h-[240px] flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-border-subtle bg-surface-sunken/50 px-6 text-center">
              <p className="text-sm font-medium text-content-secondary">
                Belum ada pegawai yang diproyeksikan naik pada {tahun}
              </p>
              <p className="text-xs text-content-tertiary">
                Pilih tahun lain di atas atau lengkapi capaian AK bulanan.
              </p>
            </div>
          )}
        </SectionCard>
      </div>

      {/* Antrean tindak lanjut — deep-link ke daftar usulan terfilter */}
      <section aria-label="Antrean Tindak Lanjut">
        <p className="mb-3 text-xs font-medium uppercase tracking-wide text-content-tertiary">
          Antrean Tindak Lanjut
        </p>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {/* Kohort pegawai (sebagian belum punya usulan) — tidak ada daftar
              terfilter yang setara, jadi kartu ini tidak berupa tautan. */}
          <KpiCard
            title="Perlu Dokumen"
            value={String(ringkasan.perluDokumen)}
            helper="memenuhi AK, dokumen belum lengkap"
            icon={<FileWarning />}
            accent="warning"
          />
          <KpiCard
            title="Perlu Uji Kompetensi"
            value={String(ringkasan.perluUjiKompetensi)}
            helper="usulan belum lulus uji kompetensi"
            icon={<GraduationCap />}
            accent="accent"
          />
          <Link
            href={`/kenaikan-pangkat/usulan?status=SIAP_USUL`}
            className="block"
          >
            <KpiCard
              title="Siap Diusulkan"
              value={String(ringkasan.siapUsul)}
              helper="dokumen lengkap, menunggu pengajuan"
              icon={<Send />}
              accent="info"
              className="ring-1 ring-brand-accent/30 hover:ring-brand-accent"
            />
          </Link>
          <Link
            href={`/kenaikan-pangkat/usulan?status=DIUSULKAN`}
            className="block"
          >
            <KpiCard
              title="Sudah Diusulkan"
              value={String(ringkasan.sudahDiusulkan)}
              helper="usulan telah dikirimkan"
              icon={<CheckCheck />}
              accent="brand"
              className="ring-1 ring-brand-accent/30 hover:ring-brand-accent"
            />
          </Link>
        </div>
      </section>

      <DataTableCard
        title={`Daftar Proyeksi Kenaikan Pangkat — ${tahun}`}
        description="Pegawai yang proyeksi PAK-nya mencapai batas atas golongan dalam tahun berjalan."
        footer={
          <AppTablePagination
            hideWhenSinglePage
            page={page}
            total={hasil.baris.length}
            pageSize={PAGE_SIZE}
            hrefForPage={pageHref}
          />
        }
      >
        <Table className="table-polished">
          <TableHeader>
            <TableRow>
              <TableHead>Pegawai</TableHead>
              <TableHead>Jenjang</TableHead>
              <TableHead>Gol.</TableHead>
              <TableHead className="text-right">
                <TermAbbr term="PAK" /> Awal
              </TableHead>
              <TableHead className="text-right">
                Total <TermAbbr term="AK" /> {tahun}
              </TableHead>
              <TableHead className="text-right">Batas Atas</TableHead>
              <TableHead>Bulan Naik</TableHead>
              <TableHead>Periode Usulan</TableHead>
              <TableHead className="text-right">PAK Akhir</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {hasil.totalDiproyeksikan === 0 ? (
              <TableEmpty
                colSpan={9}
                title="Belum ada data PAK yang dapat diproyeksikan"
                description={
                  <>
                    Tambahkan penetapan PAK lewat{" "}
                    <code className="text-foreground">POST /api/v1/penetapan-pak</code>{" "}
                    dan capaian AK bulanan lewat{" "}
                    <code className="text-foreground">POST /api/v1/ak-bulanan</code>.
                  </>
                }
              />
            ) : hasil.baris.length === 0 ? (
              <TableEmpty
                colSpan={9}
                icon={SearchX}
                title={`Tidak ada pegawai yang diproyeksikan naik pangkat pada ${tahun}`}
              />
            ) : null}
            {rows.map((b) => (
              <TableRow key={b.pegawaiId}>
                <TableCell>
                  <Link
                    href={`/kenaikan-pangkat/pegawai/${b.pegawaiId}`}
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
                    {b.statusAk === "SUDAH_MEMENUHI"
                      ? "Sudah memenuhi"
                      : NAMA_BULAN[b.bulanKenaikanPangkat ?? 0]}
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
      </DataTableCard>
    </div>
  );
}
