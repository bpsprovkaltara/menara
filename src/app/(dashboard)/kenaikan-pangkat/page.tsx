import Link from "next/link";
import { NavLinkButton } from "@/components/ui/nav-link-button";
import {
  CheckCheck,
  FileWarning,
  GraduationCap,
  Send,
  SearchX,
  ArrowRight,
  CalendarRange,
  ClipboardList,
} from "lucide-react";
import { prisma } from "@/infrastructure/database/prisma/client";
import { DaftarKenaikanPangkat } from "@/core/use-cases/pak/DaftarKenaikanPangkat";
import { RingkasanKenaikanPangkat } from "@/core/use-cases/pak/RingkasanKenaikanPangkat";
import { NAMA_BULAN } from "@/shared/utils/pak";
import { requirePageRole } from "@/shared/lib/authz";
import { AppRole } from "@/generated/prisma/client";
import {
  Card,
  CardHeader,
  CardTitle,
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
import { StatCard } from "@/components/ui/stat-card";
import { InsightBand } from "@/components/ui/insight-band";
import { WorkbookImportDialog } from "@/components/import/workbook-import-dialog";
import { KpPipeline } from "./kp-pipeline";
import { DistribusiBulanChart } from "./distribusi-bulan-chart";
import { TablePagination } from "@bpsprovkaltara/design-system";
import { TableEmpty } from "@bpsprovkaltara/design-system";
import {
  buildPageHref,
  getPageSlice,
  parsePageParam,
} from "@/shared/utils/pagination";
import { unwrap } from "@/interface-adapters/http/unwrap";
import { TahunChips } from "./tahun-chips";
import { TermAbbr } from "@/components/ui/term-abbr";

const PAGE_SIZE = 20;

export default async function PakPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  await requirePageRole([
    AppRole.SUPER_ADMIN,
    AppRole.ADMIN,
  ]);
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
    new DaftarKenaikanPangkat(prisma).execute(tahun).then(unwrap),
    new RingkasanKenaikanPangkat(prisma).execute(tahun).then(unwrap),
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
      <PageHeader
          titleClassName="font-display"
        title="Kenaikan Pangkat"
        description="Proyeksi angka kredit (PAK) bulanan dan perkiraan bulan kenaikan pangkat pejabat fungsional."
        action={
          <div className="flex items-center gap-2">
            <WorkbookImportDialog
              kind="PAK"
              title="Import PAK"
              description="Upload workbook Proyeksi PAK untuk preview anchor, referensi, dan konflik sebelum diterapkan."
              previewEndpoint="/api/v1/import/pak/preview"
              applyEndpoint="/api/v1/import/pak/apply"
            />
            <LinkButton size="sm"
              variant="outline"
              href="/kenaikan-pangkat/periode"
              iconLeft={<CalendarRange className="h-4 w-4" />}
            >
              Master Periode
            </LinkButton>
            <LinkButton size="sm"
              variant="outline"
              href="/kenaikan-pangkat/usulan"
              iconLeft={<ClipboardList className="h-4 w-4" />}
            >
              Usulan KP
            </LinkButton>
            <NavLinkButton
              href="/kenaikan-pangkat/pegawai"
              iconRight={<ArrowRight className="h-4 w-4" />}
            >
              Data per Pegawai
            </NavLinkButton>
          </div>
        }
      />

      <TahunChips pilihanTahun={pilihanTahun} tahunAktif={tahun} />

      <InsightBand
        kicker={`KENAIKAN PANGKAT — ${tahun}`}
        value={hasil.baris.length}
        headline={`diproyeksikan naik pangkat pada ${tahun}; ${ringkasan.siapUsul} siap diusulkan sekarang.`}
        chips={[
          { label: "Memenuhi AK", value: ringkasan.memenuhiAk },
          { label: "Layak ≤ 3 Bln", value: ringkasan.layak3Bulan },
          { label: "Layak 4–6 Bln", value: ringkasan.layak6Bulan },
          { label: "Data Belum Lengkap", value: ringkasan.dataTidakLengkap },
        ]}
      />

      <div className="grid gap-4 lg:grid-cols-2">
        <SectionCard
          title="Tahapan"
          description="Alur JF menuju usulan kenaikan pangkat."
        >
          <KpPipeline ringkasan={ringkasan} />
        </SectionCard>
        {distribusiBulan.some((n) => n > 0) && (
          <SectionCard
            title="Distribusi Bulan Kenaikan Pangkat"
            description={`Jumlah pegawai per bulan proyeksi — tahun ${tahun}.`}
          >
            <DistribusiBulanChart counts={distribusiBulan} tahun={tahun} />
          </SectionCard>
        )}
      </div>

      {/* Antrean tindak lanjut — deep-link ke daftar usulan terfilter */}
      <section aria-label="Antrean Tindak Lanjut">
        <p className="mb-3 text-xs font-medium uppercase tracking-wide text-content-tertiary">
          Antrean Tindak Lanjut
        </p>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
          <Link
            href={`/kenaikan-pangkat/usulan?statusDokumen=BELUM_LENGKAP&tahun=${tahun}`}
            className="block"
          >
            <StatCard
              title="Perlu Dokumen"
              value={String(ringkasan.perluDokumen)}
              helper="memenuhi AK, dokumen belum lengkap"
              icon={<FileWarning />}
              accent="warning"
              className="ring-1 ring-brand-accent/30 hover:ring-brand-accent"
            />
          </Link>
          <StatCard
            title="Perlu Uji Kompetensi"
            value={String(ringkasan.perluUjiKompetensi)}
            helper="usulan belum lulus uji kompetensi"
            icon={<GraduationCap />}
            accent="accent"
          />
          <Link
            href={`/kenaikan-pangkat/usulan?statusUsulan=SIAP_USUL`}
            className="block"
          >
            <StatCard
              title="Siap Diusulkan"
              value={String(ringkasan.siapUsul)}
              helper="dokumen lengkap, menunggu pengajuan"
              icon={<Send />}
              accent="info"
              className="ring-1 ring-brand-accent/30 hover:ring-brand-accent"
            />
          </Link>
          <Link
            href={`/kenaikan-pangkat/usulan?statusUsulan=DIUSULKAN`}
            className="block"
          >
            <StatCard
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
        <TablePagination
            hideWhenSinglePage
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
