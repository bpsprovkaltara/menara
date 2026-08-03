import type { ReactNode } from "react";
import { NavLinkButton } from "@/components/ui/nav-link-button";
import { ArrowRight, MapPinned, Plus } from "lucide-react";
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
import { InsightBand } from "@/components/ui/insight-band";
import { WorkbookImportDialog } from "@/components/import/workbook-import-dialog";
import { SelisihSatkerChart, KebutuhanTrenChart } from "./abk-charts";
import { TablePagination } from "@bpsprovkaltara/design-system";
import {
  buildPageHref,
  getPageSlice,
  parsePageParam,
} from "@/shared/utils/pagination";
import { unwrap } from "@/interface-adapters/http/unwrap";

const MATRIX_PAGE_SIZE = 10;
const VALIDASI_PAGE_SIZE = 20;

/** Warna badge selisih: positif = kekurangan, negatif = kelebihan. */
function selisihClass(selisih: number): string {
  if (selisih > 0) return "bg-destructive/10 text-destructive";
  if (selisih < 0) return "bg-warning/15 text-warning";
  return "bg-success/10 text-success";
}

function fmtSelisih(selisih: number): string {
  return selisih > 0 ? `+${selisih}` : String(selisih);
}

export default async function PerencanaanPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  await requirePageRole([
    AppRole.SUPER_ADMIN,
    AppRole.ADMIN,
  ]);
  const sp = await searchParams;
  const abkPage = parsePageParam(sp.abkPage);
  const validasiPage = parsePageParam(sp.validasiPage);
  const tahunParam = Array.isArray(sp.tahun) ? sp.tahun[0] : sp.tahun;
  const requestedYear = tahunParam && /^\d{4}$/.test(tahunParam)
    ? Number(tahunParam)
    : undefined;
  const rekap = unwrap(
    await resolveRekapSelisihUseCase().execute({ tahun: requestedYear })
  );
  const validasi = unwrap(
    await resolveValidasiExistingUseCase().execute(rekap.tahunDipilih ?? undefined)
  );

  // Pivot baris (satker × tahun) → matriks: satker sebagai baris, tahun sebagai kolom.
  const satkerMap = new Map<
    string,
    { id: string; nama: string; kode: string | null }
  >();
  for (const b of rekap.baris) {
    if (!satkerMap.has(b.satkerId)) {
      satkerMap.set(b.satkerId, {
        id: b.satkerId,
        nama: b.satkerNama,
        kode: b.satkerKode,
      });
    }
  }
  const satkers = [...satkerMap.values()].sort((a, b) =>
    (a.kode ?? "").localeCompare(b.kode ?? "")
  );
  const satkerRows = getPageSlice(satkers, abkPage, MATRIX_PAGE_SIZE);
  const validasiRows = getPageSlice(
    validasi.ketidaksesuaian,
    validasiPage,
    VALIDASI_PAGE_SIZE
  );
  const sel = (satkerId: string, tahun: number) =>
    rekap.baris.find((b) => b.satkerId === satkerId && b.tahun === tahun);
  const pageHref = (pageParam: string, target: number) =>
    buildPageHref(
      "/perencanaan",
      {
        abkPage: String(abkPage),
        validasiPage: String(validasiPage),
        tahun: rekap.tahunDipilih == null ? undefined : String(rekap.tahunDipilih),
      },
      pageParam,
      target
    );

  const tahunTerbaru = rekap.tahunDipilih;
  const selectedYears = tahunTerbaru == null ? [] : [tahunTerbaru];
  const barisTerbaru = rekap.baris.filter((b) => b.tahun === tahunTerbaru);
  const kekuranganRows = [...barisTerbaru]
    .filter((b) => b.selisihRiil > 0)
    .sort((a, b) => b.selisihRiil - a.selisihRiil);
  const kelebihanRows = [...barisTerbaru]
    .filter((b) => b.selisihRiil < 0)
    .sort((a, b) => a.selisihRiil - b.selisihRiil);
  // rekap.total menjumlah SEMUA tahun — band ber-kicker "TAHUN X" harus
  // pakai agregat tahun terbaru saja agar angkanya tidak menyesatkan.
  const totalTerbaru = barisTerbaru.reduce(
    (acc, b) => ({
      kebutuhan: acc.kebutuhan + b.kebutuhan,
      existingAktual: acc.existingAktual + b.pegawaiTersedia,
      selisihAktual: acc.selisihAktual + b.selisihRiil,
    }),
    { kebutuhan: 0, existingAktual: 0, selisihAktual: 0 }
  );

  let headline: ReactNode;
  if (kekuranganRows.length > 0) {
    headline = (
      <>
        Kekurangan di {kekuranganRows.length} satker — terbesar di{" "}
        <strong>{kekuranganRows[0]?.satkerNama ?? "-"}</strong> (
        {fmtSelisih(kekuranganRows[0]?.selisihRiil ?? 0)})
      </>
    );
  } else if (kelebihanRows.length > 0) {
    headline = (
      <>
        Kelebihan pegawai di {kelebihanRows.length} satker — terbesar di{" "}
        <strong>{kelebihanRows[0]?.satkerNama ?? "-"}</strong> (
        {fmtSelisih(kelebihanRows[0]?.selisihRiil ?? 0)})
      </>
    );
  } else {
    headline = `Kebutuhan dan ketersediaan pegawai seimbang di seluruh satker tahun ${tahunTerbaru}.`;
  }

  const selisihChartData = [...barisTerbaru]
    .sort((a, b) => Math.abs(b.selisihRiil) - Math.abs(a.selisihRiil))
    .slice(0, 10)
    .map((b) => ({ satkerNama: b.satkerNama, selisihAktual: b.selisihRiil }));

  const trenData = rekap.tren.map((row) => ({
    tahun: row.tahun,
    kebutuhan: row.kebutuhan,
    existingAktual: row.existingAktual,
  }));

  const maxAbsSelisih = Math.max(
    1,
    ...rekap.baris.map((b) => Math.abs(b.selisihRiil))
  );

  return (
    <div className="space-y-6">
      <PageHeader
        titleClassName="font-display"
        title="Perencanaan Kebutuhan (ABK)"
        description="Kebutuhan vs ketersediaan pegawai per satuan kerja, berbasis Analisis Beban Kerja (Kepka 182 Tahun 2024)."
        action={
          <div className="flex flex-wrap items-center gap-2">
            <WorkbookImportDialog
              kind="ABK"
              title="Import ABK"
              description="Upload workbook ABK Kepka 182 untuk preview perubahan formasi, kebutuhan, dan penugasan sebelum diterapkan."
              previewEndpoint="/api/v1/import/abk/preview"
              applyEndpoint="/api/v1/import/abk/apply"
            />
            <LinkButton size="sm"
              variant="outline"
              href="/perencanaan/peta-jabatan"
              iconLeft={<MapPinned className="h-4 w-4" />}
            >
              Peta Jabatan
            </LinkButton>
            <LinkButton size="sm" variant="outline" href="/perencanaan/proyeksi">
              Proyeksi
            </LinkButton>
            <NavLinkButton
              href="/perencanaan/formasi"
              iconRight={<ArrowRight className="h-4 w-4" />}
            >
              Daftar Formasi
            </NavLinkButton>
          </div>
        }
      />

      {rekap.tahunTersedia.length > 0 && (
        <nav className="flex flex-wrap items-center gap-2" aria-label="Tahun kebutuhan ABK">
          <span className="mr-1 text-sm text-muted-foreground">Tahun kebutuhan:</span>
          {rekap.tahunTersedia.map((tahun) => (
            <LinkButton size="sm"
              key={tahun}
              href={`/perencanaan?tahun=${tahun}`}
              variant={tahun === rekap.tahunDipilih ? "default" : "outline"}
            >
              {tahun}
            </LinkButton>
          ))}
          <span className="text-xs text-muted-foreground">
            Kondisi pegawai per {rekap.tanggalAcuan}
          </span>
        </nav>
      )}

      {rekap.baris.length === 0 ? (
        <SectionCard>
          <EmptyState
            illustration="empty"
            title="Belum ada data ABK"
            description="Tambahkan formasi jabatan lalu tetapkan angka kebutuhan tahunan untuk mulai menganalisis beban kerja."
            compact
          />
          <div className="flex flex-wrap justify-center gap-2 pb-2">
            <LinkButton size="sm"
              href="/perencanaan/formasi/baru"
              iconLeft={<Plus className="h-4 w-4" />}
            >
              Tambah Formasi
            </LinkButton>
            <LinkButton size="sm" variant="outline" href="/perencanaan/formasi">
              Lihat Daftar Formasi
            </LinkButton>
          </div>
        </SectionCard>
      ) : (
        <>
          <InsightBand
            kicker={`PERENCANAAN ABK — TAHUN ${tahunTerbaru}`}
            value={
              rekap.total.kekuranganBruto > 0
                ? rekap.total.kekuranganBruto
                : rekap.total.kelebihanBruto
            }
            valueSuffix="pegawai"
            headline={headline}
            chips={[
              { label: "Kebutuhan", value: totalTerbaru.kebutuhan },
              { label: "Pegawai Tersedia", value: totalTerbaru.existingAktual },
              { label: "Terpetakan", value: rekap.total.terpetakanFormasi },
              { label: "Kelebihan Bruto", value: rekap.total.kelebihanBruto },
            ]}
          />

          <div className="grid gap-4 lg:grid-cols-[3fr_2fr]">
            <SectionCard
              title="Selisih Terbesar per Satuan Kerja"
              description={`Top ${selisihChartData.length} satker dengan gap terbesar — tahun ${tahunTerbaru}.`}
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

          <SectionCard
            title="Matriks Selisih per Satuan Kerja"
            description={`Angka tiap sel menunjukkan berapa pegawai yang masih kurang (angka positif) atau berlebih (angka negatif) di satuan kerja itu, dihitung dari kebutuhan tahun tersebut dikurangi pegawai yang tersedia per ${rekap.tanggalAcuan}.`}
            noPadding
          >
            <div className="overflow-x-auto">
            <Table className="table-polished">
              <TableHeader>
                <TableRow>
                  <TableHead>Satuan Kerja</TableHead>
                  {selectedYears.map((t) => (
                    <TableHead key={t} className="text-center">
                      {t}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {satkerRows.map((s) => (
                  <TableRow key={s.id}>
                    <TableCell>
                      <div className="font-medium text-foreground">
                        {s.nama}
                      </div>
                      {s.kode && (
                        <div className="text-xs text-muted-foreground">
                          {s.kode}
                        </div>
                      )}
                    </TableCell>
                    {selectedYears.map((t) => {
                      const cell = sel(s.id, t);
                      if (!cell) {
                        return (
                          <TableCell
                            key={t}
                            className="text-center text-muted-foreground"
                          >
                            –
                          </TableCell>
                        );
                      }
                      const alpha = Math.min(
                        0.25,
                        0.06 + (0.19 * Math.abs(cell.selisihRiil)) / maxAbsSelisih
                      );
                      const tintVar =
                            cell.selisihRiil > 0
                          ? "var(--destructive)"
                          : cell.selisihRiil < 0
                            ? "var(--chart-3)"
                            : null;
                      return (
                        <TableCell
                          key={t}
                          className="text-center"
                          style={
                            tintVar
                              ? { backgroundColor: `hsl(${tintVar} / ${alpha})` }
                              : undefined
                          }
                        >
                          <span
                            className={`inline-block rounded px-2 py-0.5 text-xs font-semibold ${selisihClass(
                              cell.selisihRiil
                            )}`}
                          >
                            {fmtSelisih(cell.selisihRiil)}
                          </span>
                          <div className="mt-1 text-xs text-muted-foreground">
                            {cell.kebutuhan} / {cell.pegawaiTersedia}
                          </div>
                          <div className="mt-0.5 text-[11px] text-muted-foreground">
                            Terpetakan: {cell.terpetakanFormasi}
                          </div>
                          {cell.existing !== cell.existingAktual && (
                            <div className="mt-0.5 text-[11px] text-warning">
                              Manual: {cell.existing}
                            </div>
                          )}
                        </TableCell>
                      );
                    })}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            </div>
            <TablePagination
              hideWhenSinglePage
              page={abkPage}
              total={satkers.length}
              pageSize={MATRIX_PAGE_SIZE}
              hrefForPage={(target) => pageHref("abkPage", target)}
              className="border-t px-6 py-4 flex items-center justify-between gap-3 text-sm"
            />
          </SectionCard>

          <SectionCard
            title="Kualitas Pemetaan Pegawai"
            description="Pegawai tersedia tetap dihitung pada tingkat satker; pemetaan formasi yang belum tuntas ditampilkan terpisah."
          >
            <div className="grid gap-3 sm:grid-cols-4">
              <div><div className="text-xs text-muted-foreground">Belum terpetakan</div><div className="text-xl font-semibold">{rekap.total.belumTerpetakan}</div></div>
              <div><div className="text-xs text-muted-foreground">Konflik</div><div className="text-xl font-semibold">{rekap.total.konflik}</div></div>
              <div><div className="text-xs text-muted-foreground">Tugas belajar</div><div className="text-xl font-semibold">{rekap.total.tugasBelajar}</div></div>
              <div><div className="text-xs text-muted-foreground">Status belum lengkap</div><div className="text-xl font-semibold">{rekap.total.statusTidakLengkap}</div></div>
            </div>
            <div className="mt-4">
              <LinkButton size="sm"
                variant="outline"
                href={`/perencanaan/peta-jabatan?tahun=${rekap.tahunDipilih}`}
                iconLeft={<MapPinned className="h-4 w-4" />}
              >
                Buka Peta Jabatan
              </LinkButton>
            </div>
          </SectionCard>

          <SectionCard
            title={
              <>
                Validasi Existing
                {validasi.tahun != null && (
                  <span className="font-normal text-content-tertiary">
                    {" "}
                    — tahun {validasi.tahun}
                  </span>
                )}
                {!validasi.cocok && (
                  <span className="ml-2 inline-flex items-center rounded-full bg-feedback-warning-bg px-2 py-0.5 text-[11px] font-semibold text-feedback-warning">
                    {validasi.ketidaksesuaian.length} tidak sesuai
                  </span>
                )}
              </>
            }
            description="Membandingkan angka existing dengan jumlah penugasan jabatan efektif pada tahun terkait."
          >
              {validasi.cocok ? (
                <p className="text-sm text-success">
                  Semua angka existing manual cocok dengan existing aktual.
                </p>
              ) : (
                <Table className="table-polished">
                  <TableHeader>
                    <TableRow>
                      <TableHead>Jabatan</TableHead>
                      <TableHead>Satuan Kerja</TableHead>
                      <TableHead className="text-center">Tercatat</TableHead>
                      <TableHead className="text-center">
                        Terpetakan Aktual
                      </TableHead>
                      <TableHead className="text-center">Selisih</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {validasiRows.map((k) => (
                      <TableRow key={k.formasiJabatanId}>
                        <TableCell>{k.namaJabatan}</TableCell>
                        <TableCell className="text-muted-foreground">
                          {k.satkerNama}
                        </TableCell>
                        <TableCell className="text-center text-muted-foreground">
                          {k.existingTercatat}
                        </TableCell>
                        <TableCell className="text-center text-muted-foreground">
                          {k.penugasanAktif}
                        </TableCell>
                        <TableCell className="text-center font-medium text-destructive">
                          {fmtSelisih(k.selisih)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
              {!validasi.cocok && (
                <TablePagination
                  hideWhenSinglePage
                  page={validasiPage}
                  total={validasi.ketidaksesuaian.length}
                  pageSize={VALIDASI_PAGE_SIZE}
                  hrefForPage={(target) => pageHref("validasiPage", target)}
                />
              )}
          </SectionCard>
        </>
      )}
    </div>
  );
}
