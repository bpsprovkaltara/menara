import Link from "next/link";
import { notFound } from "next/navigation";
import { Briefcase } from "lucide-react";
import {
  resolveGetFormasiDetailPageDataUseCase,
  resolveGetKebutuhanFormDataUseCase,
  resolveGetPenugasanFormDataUseCase,
} from "@/application/composition/perencanaan";
import { resolveRekomendasiPenugasanUseCase } from "@/application/composition/abk";
import { resolveOpsiSatkerUseCase } from "@/application/composition/pegawai";
import { buildPageHref, getPageSkip, parsePageParam } from "@/shared/utils/pagination";
import {
  JENIS_JABATAN_LABELS,
  STATUS_PENGISIAN_LABELS,
} from "@/shared/constants";
import { FormasiEditDialog } from "./formasi-edit-form";
import { requirePageRole } from "@/shared/lib/authz";
import { HR_READ_ROLES } from "@/shared/lib/roles";
import {
  DeleteFormasiButton,
  DeletePenugasanButton,
  TutupPenugasanButton,
} from "./inline-buttons";
import { StatusBadge } from "@/presentation/components/ui/status-badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/presentation/components/ui/table";

import { DetailHero } from "@/presentation/components/app/detail-hero";
import { SectionCard } from "@/presentation/components/patterns/section-card";
import { TableEmpty } from "@/presentation/components/ui/table-empty";
import { SetBreadcrumbLabel } from "@/presentation/components/layout/set-breadcrumb-label";

import { RekonsiliasiPegawaiPanel } from "./rekonsiliasi-pegawai-panel";
import {
  KebutuhanFormSheetButton,
  PenugasanFormSheetButton,
} from "./formasi-sheets";
import { unwrap } from "@/interface-adapters/http/unwrap";
import { AppTablePagination } from "@/presentation/lib/ds-link";

const PAGE_SIZE = 10;

function fmtDate(d: Date | null): string {
  if (!d) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(d);
}

function selisihClass(selisih: number): string {
  if (selisih > 0) return "bg-destructive/10 text-destructive";
  if (selisih < 0) return "bg-warning/15 text-warning";
  return "bg-success/10 text-success";
}

export default async function FormasiDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  await requirePageRole(HR_READ_ROLES);
  const { id } = await params;
  const sp = await searchParams;
  const kebutuhanPage = parsePageParam(sp.kebutuhanPage);
  const penugasanPage = parsePageParam(sp.penugasanPage);

  const tahunDefault = new Date().getFullYear();
  const [dataResult, satkerResult, rekomendasi, kebutuhanFormResult, penugasanFormResult] =
    await Promise.all([
      resolveGetFormasiDetailPageDataUseCase().execute({
        formasiId: id,
        kebutuhanSkip: getPageSkip(kebutuhanPage, PAGE_SIZE),
        kebutuhanTake: PAGE_SIZE,
        penugasanSkip: getPageSkip(penugasanPage, PAGE_SIZE),
        penugasanTake: PAGE_SIZE,
      }),
      resolveOpsiSatkerUseCase().execute(),
      resolveRekomendasiPenugasanUseCase().execute(id, 8),
      resolveGetKebutuhanFormDataUseCase().execute({
        formasiId: id,
        tahun: tahunDefault,
      }),
      resolveGetPenugasanFormDataUseCase().execute({ formasiId: id }),
    ]);
  const data = unwrap(dataResult);
  const { formasi, kebutuhan, totalKebutuhan, penugasan, totalPenugasan, jabatanKatalog } =
    data;
  const satker = unwrap(satkerResult).satker;
  const rekomendasiRows = unwrap(rekomendasi);
  const kebutuhanFormData = unwrap(kebutuhanFormResult);
  const penugasanFormData = unwrap(penugasanFormResult);

  if (!formasi) notFound();

  const jenjangOptions = kebutuhanFormData.jenjangOptions;
  const jenjangIdByNama = new Map(jenjangOptions.map((j) => [j.nama, j.id]));
  const defaultKebutuhan = kebutuhanFormData.existing ?? {
    tahun: tahunDefault,
    kebutuhan: 0,
    detail: [],
  };
  const pegawaiPenugasanOptions = penugasanFormData.pegawaiOptions.map((row) => ({
    id: row.id,
    nama: row.namaLengkap,
    nip: row.nip,
  }));

  const pageHref = (pageParam: string, target: number) =>
    buildPageHref(
      `/perencanaan/formasi/${formasi.id}`,
      {
        kebutuhanPage: String(kebutuhanPage),
        penugasanPage: String(penugasanPage),
      },
      pageParam,
      target
    );

  const jabatanOptions = jabatanKatalog.map((row) => ({
    id: row.id,
    nama: row.nama,
    keterangan: row.jenjangNama
      ? `${row.jenisJabatan} · ${row.jenjangNama}`
      : row.jenisJabatan,
  }));

  return (
    <div className="space-y-6">
      <SetBreadcrumbLabel label={formasi.jabatanNama} />
      <DetailHero
        title={formasi.jabatanNama}
        icon={<Briefcase />}
        actions={
          <FormasiEditDialog
            formasiId={formasi.id}
            satkerOptions={satker}
            jabatanOptions={jabatanOptions}
            defaults={{
              satkerId: formasi.satkerId,
              jabatanId: formasi.jabatanId,
            }}
          />
        }
        badges={
          <>
            <StatusBadge variant="secondary">
              {formasi.satkerNama}
              {formasi.satkerKodeBps && ` (${formasi.satkerKodeBps})`}
            </StatusBadge>
            <StatusBadge variant="default">
              {JENIS_JABATAN_LABELS[formasi.jenisJabatan]}
            </StatusBadge>
            {formasi.jenjangNama && (
              <StatusBadge variant="outline">
                {formasi.jenjangNama}
              </StatusBadge>
            )}
          </>
        }
      />

      <SectionCard
        title="Kebutuhan per Tahun"
        description="Selisih aktual = kebutuhan − pegawai aktif efektif tahun itu."
        action={
          <KebutuhanFormSheetButton
            formasiId={formasi.id}
            jabatanNama={formasi.jabatanNama}
            jenjangOptions={jenjangOptions}
            defaults={defaultKebutuhan}
          />
        }
        noPadding
      >
        <div className="overflow-x-auto">
          <Table className="table-polished">
            <TableHeader>
              <TableRow>
                <TableHead>Tahun</TableHead>
                <TableHead className="text-right">Kebutuhan</TableHead>
                <TableHead className="text-right">Terisi</TableHead>
                <TableHead className="text-right">Selisih</TableHead>
                <TableHead>Rincian Jenjang</TableHead>
                <TableHead className="text-right" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {totalKebutuhan === 0 && (
                <TableEmpty
                  colSpan={6}
                  title="Belum ada angka kebutuhan tahunan"
                  description="Tetapkan kebutuhan lewat tombol Set Kebutuhan di atas."
                  action={
                    <KebutuhanFormSheetButton
                      formasiId={formasi.id}
                      jabatanNama={formasi.jabatanNama}
                      jenjangOptions={jenjangOptions}
                      defaults={defaultKebutuhan}
                    />
                  }
                />
              )}
              {kebutuhan.map((k) => {
                const existingAktual = k.existingAktual;
                const selisih = k.kebutuhan - existingAktual;
                return (
                  <TableRow key={k.id}>
                    <TableCell className="font-medium">{k.tahun}</TableCell>
                    <TableCell className="text-right text-muted-foreground">
                      {k.kebutuhan}
                    </TableCell>
                    <TableCell className="text-right text-muted-foreground">
                      {existingAktual}
                    </TableCell>
                    <TableCell className="text-right">
                      <span
                        className={`rounded px-2 py-0.5 text-xs font-semibold ${selisihClass(
                          selisih
                        )}`}
                      >
                        {selisih > 0 ? `+${selisih}` : selisih}
                      </span>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {k.detail.length === 0 ? (
                        <span className="text-muted-foreground">—</span>
                      ) : (
                        <span className="text-xs">
                          {k.detail
                            .map((d) => `${d.jenjangNama}: ${d.jumlah}`)
                            .join(" · ")}
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <KebutuhanFormSheetButton
                        formasiId={formasi.id}
                        jabatanNama={formasi.jabatanNama}
                        jenjangOptions={jenjangOptions}
                        defaults={{
                          tahun: k.tahun,
                          kebutuhan: k.kebutuhan,
                          detail: k.detail
                            .map((d) => {
                              const jenjangJabatanId = jenjangIdByNama.get(d.jenjangNama);
                              return jenjangJabatanId
                                ? { jenjangJabatanId, jumlah: d.jumlah }
                                : null;
                            })
                            .filter((d): d is { jenjangJabatanId: string; jumlah: number } => d !== null),
                        }}
                        label="Ubah"
                        triggerVariant="ghost"
                        showIcon={false}
                      />
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
        <AppTablePagination
          hideWhenSinglePage
          page={kebutuhanPage}
          total={totalKebutuhan}
          pageSize={PAGE_SIZE}
          hrefForPage={(target) => pageHref("kebutuhanPage", target)}
          className="border-t px-6 py-4 flex items-center justify-between gap-3 text-sm"
        />
      </SectionCard>

      <SectionCard
        title="Rekonsiliasi Pegawai"
        description="Kandidat aktif di satuan kerja yang sama dan belum punya penugasan aktif."
      >
        <RekonsiliasiPegawaiPanel
          formasiId={formasi.id}
          candidates={rekomendasiRows}
        />
      </SectionCard>

      <SectionCard
        title="Penugasan Jabatan"
        description="Pegawai yang menempati formasi ini."
        action={
          <PenugasanFormSheetButton
            formasiId={formasi.id}
            jabatanNama={formasi.jabatanNama}
            pegawaiOptions={pegawaiPenugasanOptions}
          />
        }
        noPadding
      >
        <div className="overflow-x-auto">
          <Table className="table-polished">
            <TableHeader>
              <TableRow>
                <TableHead>Pegawai</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Mulai</TableHead>
                <TableHead>Selesai</TableHead>
                <TableHead className="text-right" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {totalPenugasan === 0 && (
                <TableEmpty
                  colSpan={5}
                  title="Belum ada penugasan"
                  description="Tambahkan penugasan lewat tombol di atas."
                  action={
                    <PenugasanFormSheetButton
                      formasiId={formasi.id}
                      jabatanNama={formasi.jabatanNama}
                      pegawaiOptions={pegawaiPenugasanOptions}
                    />
                  }
                />
              )}
              {penugasan.map((p) => (
                <TableRow key={p.id}>
                  <TableCell>
                    <Link
                      href={`/pegawai/${p.pegawaiId}`}
                      className="font-medium text-primary hover:underline"
                    >
                      {p.pegawaiNama}
                    </Link>
                    <div className="text-xs text-muted-foreground">
                      {p.pegawaiNip}
                    </div>
                  </TableCell>
                  <TableCell>
                    {STATUS_PENGISIAN_LABELS[p.statusPengisian]}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {fmtDate(p.tglMulai)}
                  </TableCell>
                  <TableCell>
                    {p.tglSelesai ? (
                      <span className="text-muted-foreground">
                        {fmtDate(p.tglSelesai)}
                      </span>
                    ) : (
                      <StatusBadge variant="approved">Aktif</StatusBadge>
                    )}
                  </TableCell>
                  <TableCell className="space-x-3 text-right">
                    {!p.tglSelesai && (
                      <TutupPenugasanButton penugasanId={p.id} />
                    )}
                    <DeletePenugasanButton penugasanId={p.id} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
        <AppTablePagination
          hideWhenSinglePage
          page={penugasanPage}
          total={totalPenugasan}
          pageSize={PAGE_SIZE}
          hrefForPage={(target) => pageHref("penugasanPage", target)}
          className="border-t px-6 py-4 flex items-center justify-between gap-3 text-sm"
        />
      </SectionCard>

      <SectionCard
        title={<span className="text-destructive">Zona Berbahaya</span>}
        className="border-destructive/40"
      >
        <p className="mb-3 text-xs text-muted-foreground">
          Menghapus formasi akan menonaktifkannya. Baris kebutuhan dan
          penugasan terkait juga ikut hilang dari laporan.
        </p>
        <DeleteFormasiButton formasiId={formasi.id} />
      </SectionCard>
    </div>
  );
}
