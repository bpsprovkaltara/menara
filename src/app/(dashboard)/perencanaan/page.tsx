/**
 * Direction contract — halaman ringkasan modul Perencanaan ABK.
 *
 * THESIS      Halaman ini rantai rekonsiliasi dari kepala pegawai aktif ke
 *             kursi formasi yang terisi; tiap kebocorannya antrean kerja yang
 *             bisa diklik. Menolak susunan default kategori: tumpukan kartu KPI
 *             + tabel paginasi yang menyajikan angka tanpa arah.
 * OWN-WORLD   Dunia visual Menara tidak berubah (DESIGN.md): kanvas off-white
 *             hangat, kartu putih border halus + shadow-elevation-1, IBM Plex
 *             Sans, Fraunces hanya di InsightBand. Warna gap disatukan lewat
 *             SelisihBadge: kekurangan --chart-4, kelebihan --chart-3.
 * STORY       Operator melihat satu persen pemenuhan, membaca rantai aktif →
 *             tersedia → mengisi formasi beserta luruhnya, lalu mengklik luruh
 *             terbesar dan mendarat di Peta Jabatan yang sudah terfilter.
 * FIRST VIEW  PageHeader + chips tahun (kondisi per tanggal acuan), InsightBand
 *             (persen pemenuhan + 4 chip konteks), lalu Rantai Rekonsiliasi
 *             selebar halaman. Aksi primer adalah angka-luruh yang bisa diklik
 *             di dalam rantai itu.
 * FORM        Rantai rekonsiliasi (funnel) — kandidat 3 dari daftar terurut,
 *             seed key 2415ff7a.
 * FINISH      unreviewed and undocumented is unfinished; this build ends with
 *             the finish review, the verdict, and DESIGN.md
 */

import { Plus } from "lucide-react";
import {
  resolveRekapSelisihUseCase,
  resolveValidasiExistingUseCase,
} from "@/application/composition/abk";
import { requirePageRole } from "@/shared/lib/authz";
import { AppRole } from "@/generated/prisma/client";
import {
  EmptyState,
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
import { SelisihBadge } from "@/components/ui/selisih-badge";
import { RowDetailLink } from "@/components/ui/row-detail-link";
import { WorkbookImportDialog } from "@/components/import/workbook-import-dialog";
import { SelisihSatkerChart, KebutuhanTrenChart } from "./abk-charts";
import { RantaiRekonsiliasiView } from "./rantai-rekonsiliasi";
import { hitungRantaiRekonsiliasi, ringkasHeadlineAbk } from "./abk-presenters";
import { hitungPemenuhan } from "@/shared/utils/pemenuhan";
import { labelSingkatSatker } from "@/shared/utils/satker";
import { TablePagination } from "@bpsprovkaltara/design-system";
import {
  buildPageHref,
  getPageSlice,
  parsePageParam,
} from "@/shared/utils/pagination";
import { unwrap } from "@/interface-adapters/http/unwrap";

const VALIDASI_PAGE_SIZE = 20;

export default async function PerencanaanPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  await requirePageRole([AppRole.SUPER_ADMIN, AppRole.ADMIN]);
  const sp = await searchParams;
  const validasiPage = parsePageParam(sp.validasiPage);
  const tahunParam = Array.isArray(sp.tahun) ? sp.tahun[0] : sp.tahun;
  const requestedYear =
    tahunParam && /^\d{4}$/.test(tahunParam) ? Number(tahunParam) : undefined;

  const rekap = unwrap(
    await resolveRekapSelisihUseCase().execute({ tahun: requestedYear })
  );
  const validasi = unwrap(
    await resolveValidasiExistingUseCase().execute(rekap.tahunDipilih ?? undefined)
  );

  const tahun = rekap.tahunDipilih;
  const { total } = rekap;

  const persenTerpenuhi =
    hitungPemenuhan({
      kebutuhan: total.kebutuhan,
      tersedia: total.pegawaiTersedia,
      terpetakan: total.terpetakanFormasi,
      belumTerpetakan: total.belumTerpetakan,
      konflik: total.konflik,
    })?.persen ?? 0;
  const rantai = hitungRantaiRekonsiliasi(total);
  const headline = ringkasHeadlineAbk(rekap.baris, tahun);

  const barisTerurut = [...rekap.baris].sort(
    (a, b) => b.selisihRiil - a.selisihRiil
  );
  const satkerKekurangan = rekap.baris.filter((b) => b.selisihRiil > 0).length;
  const selisihChartData = [...rekap.baris]
    .sort((a, b) => Math.abs(b.selisihRiil) - Math.abs(a.selisihRiil))
    .slice(0, 10)
    .map((b) => ({
      satkerNama: labelSingkatSatker(b.satkerNama),
      selisihRiil: b.selisihRiil,
    }));
  const trenData = rekap.tren.map((row) => ({
    tahun: row.tahun,
    kebutuhan: row.kebutuhan,
    existingAktual: row.existingAktual,
  }));

  const validasiRows = getPageSlice(
    validasi.ketidaksesuaian,
    validasiPage,
    VALIDASI_PAGE_SIZE
  );
  const validasiPageHref = (target: number) =>
    buildPageHref(
      "/perencanaan",
      { tahun: tahun == null ? undefined : String(tahun) },
      "validasiPage",
      target
    );

  const drillSatker = (satkerId: string) =>
    `/perencanaan/peta-jabatan?satkerId=${satkerId}` +
    (tahun == null ? "" : `&tahun=${tahun}`);

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <PageHeader
          title="Perencanaan Kebutuhan (ABK)"
          description="Kebutuhan vs ketersediaan pegawai per satuan kerja, berbasis Analisis Beban Kerja (Kepka 182 Tahun 2024)."
          action={
            <WorkbookImportDialog
              kind="ABK"
              title="Import ABK"
              description="Upload workbook ABK Kepka 182 untuk preview perubahan formasi, kebutuhan, dan penugasan sebelum diterapkan."
              previewEndpoint="/api/v1/import/abk/preview"
              applyEndpoint="/api/v1/import/abk/apply"
            />
          }
        />

        {rekap.tahunTersedia.length > 0 && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <FilterChips
              label="Tahun kebutuhan"
              showLabel
              items={rekap.tahunTersedia.map((t) => ({
                href: `/perencanaan?tahun=${t}`,
                label: String(t),
                active: t === tahun,
              }))}
            />
            <span className="text-xs text-content-tertiary">
              Kondisi pegawai per {rekap.tanggalAcuan}
            </span>
          </div>
        )}
      </div>

      {rekap.baris.length === 0 ? (
        <SectionCard>
          <EmptyState
            illustration="empty"
            title="Belum ada data ABK"
            description="Tambahkan formasi jabatan lalu tetapkan angka kebutuhan tahunan untuk mulai menganalisis beban kerja."
            compact
          />
          <div className="flex flex-wrap justify-center gap-2 pb-2">
            <LinkButton
              size="sm"
              href="/perencanaan/peta-jabatan"
              iconLeft={<Plus className="h-4 w-4" />}
            >
              Kelola Formasi di Peta Jabatan
            </LinkButton>
          </div>
        </SectionCard>
      ) : (
        <>
          <InsightBand
            kicker={`PEMENUHAN JABATAN ${tahun}`}
            value={persenTerpenuhi}
            valueSuffix="% terpenuhi"
            headline={headline.teks}
            chips={[
              { label: "Kebutuhan", value: total.kebutuhan },
              { label: "Pegawai tersedia", value: total.pegawaiTersedia },
              { label: "Kekurangan", value: total.kekuranganBruto },
              { label: "Kelebihan", value: total.kelebihanBruto },
            ]}
          />

          <SectionCard
            title="Rantai Rekonsiliasi"
            description="Dari pegawai aktif hingga mengisi formasi — tiap yang lepas bisa ditindaklanjuti di Peta Jabatan."
          >
            <RantaiRekonsiliasiView rantai={rantai} tahun={tahun} />
          </SectionCard>

          <div className="grid gap-4 lg:grid-cols-[3fr_2fr]">
            <SectionCard
              title="Selisih Terbesar per Satuan Kerja"
              description={`Top ${selisihChartData.length} satker dengan gap terbesar — tahun ${tahun}.`}
            >
              <SelisihSatkerChart data={selisihChartData} />
            </SectionCard>
            {trenData.length > 1 && (
              <SectionCard
                title="Tren Kebutuhan vs Existing"
                description="Kebutuhan per tahun dibanding existing aktual (headcount terpetakan) pada snapshot 31 Des tahun itu."
              >
                <KebutuhanTrenChart data={trenData} />
              </SectionCard>
            )}
          </div>

          <DataTableCard
            title="Selisih per Satuan Kerja"
            description={`Kebutuhan dikurangi pegawai tersedia per ${rekap.tanggalAcuan}. Selisih positif berarti kekurangan, negatif berarti kelebihan.`}
            summary={[
              {
                label: "Satker kekurangan",
                value: `${satkerKekurangan} dari ${rekap.baris.length}`,
              },
              {
                label: validasi.cocok
                  ? "Existing tervalidasi"
                  : "Existing tidak sesuai",
                value: validasi.cocok
                  ? "sesuai"
                  : `${validasi.ketidaksesuaian.length} jabatan`,
              },
            ]}
          >
            <Table className="table-polished max-w-4xl">
              <TableHeader>
                <TableRow>
                  <TableHead>Satuan Kerja</TableHead>
                  <TableHead className="w-24 text-right">Kebutuhan</TableHead>
                  <TableHead className="w-24 text-right">Tersedia</TableHead>
                  <TableHead className="w-24 text-right">Terpetakan</TableHead>
                  <TableHead className="w-24 text-center">Selisih</TableHead>
                  <TableHead className="w-10">
                    <span className="sr-only">Aksi</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {barisTerurut.map((b) => (
                  <TableRow key={b.satkerId}>
                    <TableCell>
                      <div className="font-medium text-foreground">
                        {b.satkerNama}
                      </div>
                      {b.satkerKode && (
                        <div className="text-xs text-content-tertiary">
                          {b.satkerKode}
                        </div>
                      )}
                    </TableCell>
                    <TableCell className="text-right tabular-nums text-content-secondary">
                      {b.kebutuhan}
                    </TableCell>
                    <TableCell className="text-right tabular-nums text-content-secondary">
                      {b.pegawaiTersedia}
                    </TableCell>
                    <TableCell className="text-right tabular-nums text-content-secondary">
                      {b.terpetakanFormasi}
                    </TableCell>
                    <TableCell className="text-center">
                      <SelisihBadge selisih={b.selisihRiil} />
                    </TableCell>
                    <TableCell>
                      <RowDetailLink
                        href={drillSatker(b.satkerId)}
                        label={`Buka Peta Jabatan ${b.satkerNama}`}
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </DataTableCard>

          {!validasi.cocok && (
            <DataTableCard
              title="Validasi Existing"
              description={`Membandingkan angka existing manual dengan penugasan jabatan efektif${
                validasi.tahun != null ? ` tahun ${validasi.tahun}` : ""
              }. ${validasi.ketidaksesuaian.length} jabatan tidak sesuai.`}
              footer={
                <TablePagination
                  hideWhenSinglePage
                  page={validasiPage}
                  total={validasi.ketidaksesuaian.length}
                  pageSize={VALIDASI_PAGE_SIZE}
                  hrefForPage={validasiPageHref}
                />
              }
            >
              <Table className="table-polished">
                <TableHeader>
                  <TableRow>
                    <TableHead>Jabatan</TableHead>
                    <TableHead>Satuan Kerja</TableHead>
                    <TableHead className="text-center">Tercatat</TableHead>
                    <TableHead className="text-center">Terpetakan Aktual</TableHead>
                    <TableHead className="text-center">Selisih</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {validasiRows.map((k) => (
                    <TableRow key={k.formasiJabatanId}>
                      <TableCell>{k.namaJabatan}</TableCell>
                      <TableCell className="text-content-tertiary">
                        {k.satkerNama}
                      </TableCell>
                      <TableCell className="text-center tabular-nums text-content-secondary">
                        {k.existingTercatat}
                      </TableCell>
                      <TableCell className="text-center tabular-nums text-content-secondary">
                        {k.penugasanAktif}
                      </TableCell>
                      <TableCell className="text-center">
                        <SelisihBadge selisih={k.selisih} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </DataTableCard>
          )}
        </>
      )}
    </div>
  );
}
