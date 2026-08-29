import Link from "next/link";
import { notFound } from "next/navigation";
import { Plus, Briefcase } from "lucide-react";
import { prisma } from "@/infrastructure/database/prisma/client";
import {
  classifyWorkforceSnapshot,
  referenceDateForYear,
} from "@/core/use-cases/abk/workforce-snapshot";
import { RekomendasiPenugasan } from "@/core/use-cases/abk/RekomendasiPenugasan";
import {
  buildPageHref,
  getPageSkip,
  parsePageParam,
} from "@/shared/utils/pagination";
import {
  JENIS_JABATAN_LABELS,
  STATUS_PENGISIAN_LABELS,
} from "@/shared/constants";
import { FormasiEditDialog } from "./formasi-edit-form";
import { requirePageRole } from "@/shared/lib/authz";
import { AppRole } from "@/generated/prisma/client";
import {
  DeleteFormasiButton,
  DeletePenugasanButton,
  TutupPenugasanButton,
} from "./inline-buttons";
import {
  StatusBadge,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@bpsprovkaltara/design-system";
import { LinkButton } from "@bpsprovkaltara/design-system";
import { DetailHero } from "@/components/ui/detail-hero";
import { SectionCard } from "@/components/ui/section-card";
import { TableEmpty } from "@bpsprovkaltara/design-system";
import { SetBreadcrumbLabel } from "@/components/layout/set-breadcrumb-label";
import { TablePagination } from "@bpsprovkaltara/design-system";
import { RekonsiliasiPegawaiPanel } from "./rekonsiliasi-pegawai-panel";
import { unwrap } from "@/interface-adapters/http/unwrap";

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
  await requirePageRole([
    AppRole.SUPER_ADMIN,
    AppRole.ADMIN,
  ]);
  const { id } = await params;
  const sp = await searchParams;
  const kebutuhanPage = parsePageParam(sp.kebutuhanPage);
  const penugasanPage = parsePageParam(sp.penugasanPage);

  const [
    formasi,
    kebutuhan,
    totalKebutuhan,
    penugasan,
    penugasanAktual,
    totalPenugasan,
    satker,
    katalogJabatan,
    rekomendasi,
  ] = await Promise.all([
    prisma.formasiJabatan.findFirst({
      where: { id, deletedAt: null },
      include: {
        satker: { select: { name: true, kodeBps: true } },
        jabatan: {
          select: {
            id: true,
            nama: true,
            jenisJabatan: true,
            jenjangJabatan: { select: { nama: true } },
          },
        },
      },
    }),
    prisma.kebutuhanPegawai.findMany({
      where: { formasiJabatanId: id },
      include: {
        detail: { include: { jenjangJabatan: { select: { nama: true } } } },
      },
      orderBy: { tahun: "asc" },
      skip: getPageSkip(kebutuhanPage, PAGE_SIZE),
      take: PAGE_SIZE,
    }),
    prisma.kebutuhanPegawai.count({ where: { formasiJabatanId: id } }),
    prisma.penugasanJabatan.findMany({
      where: { formasiJabatanId: id },
      include: {
        pegawai: { select: { id: true, namaLengkap: true, nip: true } },
      },
      orderBy: [
        { tglSelesai: { sort: "asc", nulls: "first" } },
        { createdAt: "desc" },
      ],
      skip: getPageSkip(penugasanPage, PAGE_SIZE),
      take: PAGE_SIZE,
    }),
    prisma.penugasanJabatan.findMany({
      // Semua penugasan pegawai yang pernah ditugaskan di formasi ini —
      // penugasan lain diperlukan agar deteksi konflik multi-penugasan
      // bekerja sama dengan classifyWorkforceSnapshot di Peta Jabatan.
      where: {
        formasiJabatan: { deletedAt: null },
        pegawai: { penugasanJabatan: { some: { formasiJabatanId: id } } },
      },
      select: {
        id: true,
        pegawaiId: true,
        formasiJabatanId: true,
        tglMulai: true,
        tglSelesai: true,
        pegawai: {
          select: {
            id: true,
            unitKerjaId: true,
            status: true,
            deletedAt: true,
            statusKepegawaian: true,
          },
        },
        formasiJabatan: { select: { id: true, satkerId: true } },
      },
    }),
    prisma.penugasanJabatan.count({ where: { formasiJabatanId: id } }),
    prisma.unitKerja.findMany({
      where: { deletedAt: null, kodeBps: { not: null } },
      select: { id: true, name: true },
      orderBy: { kodeBps: "asc" },
    }),
    // Katalog jabatan sebagai pilihan form edit. Jabatan nonaktif tidak
    // ditawarkan untuk kursi baru, tapi kursi yang sudah memakainya tetap sah.
    prisma.jabatan.findMany({
      where: { aktif: true },
      select: {
        id: true,
        nama: true,
        jenisJabatan: true,
        jenjangJabatan: { select: { nama: true } },
      },
      orderBy: { nama: "asc" },
    }),
    new RekomendasiPenugasan(prisma).execute(id, 8).then(unwrap),
  ]);

  if (!formasi) notFound();

  // Rumus "Existing Aktual" yang sama dengan Peta Jabatan dan RekapSelisih:
  // classifyWorkforceSnapshot — hanya pegawai terpetakan valid (aktif, bukan
  // tugas belajar, status lengkap, penugasan tunggal, satker cocok) yang dihitung.
  const formasiTerkaits = new Map(
    penugasanAktual.map((row) => [row.formasiJabatan.id, row.formasiJabatan])
  );
  const pegawaiTerkaits = new Map(
    penugasanAktual.map((row) => [row.pegawai.id, row.pegawai])
  );
  const existingAktualFor = (tahun: number): number => {
    const workforce = classifyWorkforceSnapshot({
      tanggalAcuan: referenceDateForYear(tahun, new Date()),
      formasi: [...formasiTerkaits.values()].map((f) => ({
        id: f.id,
        satkerId: f.satkerId,
      })),
      pegawai: [...pegawaiTerkaits.values()].map((p) => ({
        id: p.id,
        unitKerjaId: p.unitKerjaId,
        status: p.status,
        statusKepegawaian: p.statusKepegawaian,
        deletedAt: p.deletedAt,
      })),
      penugasan: penugasanAktual.map((row) => ({
        id: row.id,
        pegawaiId: row.pegawaiId,
        formasiJabatanId: row.formasiJabatanId,
        tglMulai: row.tglMulai,
        tglSelesai: row.tglSelesai,
      })),
    });
    return Object.values(workforce.byEmployeeId).filter(
      (row) => row.bucket === "terpetakan" && row.formasiJabatanId === formasi.id
    ).length;
  };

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

  const jabatanOptions = katalogJabatan.map((row) => ({
    id: row.id,
    nama: row.nama,
    keterangan: row.jenjangJabatan
      ? `${row.jenisJabatan} · ${row.jenjangJabatan.nama}`
      : row.jenisJabatan,
  }));

  return (
    <div className="space-y-6">
      <SetBreadcrumbLabel label={formasi.jabatan.nama} />
      <DetailHero
        title={formasi.jabatan.nama}
        icon={<Briefcase />}
        badges={
          <>
            <StatusBadge variant="secondary">
              {formasi.satker.name}
              {formasi.satker.kodeBps && ` (${formasi.satker.kodeBps})`}
            </StatusBadge>
            <StatusBadge variant="default">
              {JENIS_JABATAN_LABELS[formasi.jabatan.jenisJabatan]}
            </StatusBadge>
            {formasi.jabatan.jenjangJabatan && (
              <StatusBadge variant="outline">
                {formasi.jabatan.jenjangJabatan.nama}
              </StatusBadge>
            )}
          </>
        }
      />

      <SectionCard
        title="Informasi Formasi"
        action={
          <FormasiEditDialog
            formasiId={formasi.id}
            satkerOptions={satker.map((s) => ({ id: s.id, nama: s.name }))}
            jabatanOptions={jabatanOptions}
            defaults={{
              satkerId: formasi.satkerId,
              jabatanId: formasi.jabatanId,
            }}
          />
        }
      >
        <p className="text-sm text-muted-foreground">
          Ubah nama jabatan, satuan kerja, jenis, atau jenjang melalui tombol
          Edit.
        </p>
      </SectionCard>

      <SectionCard
        title="Kebutuhan per Tahun"
        description="Selisih aktual = kebutuhan − pegawai aktif efektif tahun itu."
        action={
          <LinkButton
            variant="outline"
            size="sm"
            iconLeft={<Plus className="h-4 w-4" />}
            href={`/perencanaan/formasi/${formasi.id}/kebutuhan`}
          >
            Set Kebutuhan
          </LinkButton>
        }
        noPadding
      >
        <div className="overflow-x-auto">
          <Table className="table-polished">
            <TableHeader>
              <TableRow>
                <TableHead>Tahun</TableHead>
                <TableHead className="text-right">Kebutuhan</TableHead>
                <TableHead className="text-right">Existing Aktual</TableHead>
                <TableHead className="text-right">Existing Manual</TableHead>
                <TableHead className="text-right">Selisih Aktual</TableHead>
                <TableHead>Rincian Jenjang</TableHead>
                <TableHead className="text-right" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {totalKebutuhan === 0 && (
                <TableEmpty
                  colSpan={7}
                  title="Belum ada angka kebutuhan tahunan"
                  description="Tetapkan kebutuhan lewat tombol Set Kebutuhan di atas."
                  action={
                    <LinkButton
                      size="sm"
                      variant="outline"
                      iconLeft={<Plus className="h-4 w-4" />}
                      href={`/perencanaan/formasi/${formasi.id}/kebutuhan`}
                    >
                      Set Kebutuhan
                    </LinkButton>
                  }
                />
              )}
              {kebutuhan.map((k) => {
                const existingAktual = existingAktualFor(k.tahun);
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
                        className={
                          k.existing !== existingAktual
                            ? "text-warning"
                            : "text-muted-foreground"
                        }
                      >
                        {k.existing}
                      </span>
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
                            .map((d) => `${d.jenjangJabatan.nama}: ${d.jumlah}`)
                            .join(" · ")}
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <Link
                        href={`/perencanaan/formasi/${formasi.id}/kebutuhan?tahun=${k.tahun}`}
                        className="text-xs text-primary hover:underline"
                      >
                        Ubah
                      </Link>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
        <TablePagination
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
          candidates={rekomendasi}
        />
      </SectionCard>

      <SectionCard
        title="Penugasan Jabatan"
        description="Pegawai yang menempati formasi ini."
        action={
          <LinkButton
            variant="outline"
            size="sm"
            iconLeft={<Plus className="h-4 w-4" />}
            href={`/perencanaan/formasi/${formasi.id}/penugasan`}
          >
            Tambah Penugasan
          </LinkButton>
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
                    <LinkButton
                      size="sm"
                      variant="outline"
                      iconLeft={<Plus className="h-4 w-4" />}
                      href={`/perencanaan/formasi/${formasi.id}/penugasan`}
                    >
                      Tambah Penugasan
                    </LinkButton>
                  }
                />
              )}
              {penugasan.map((p) => (
                <TableRow key={p.id}>
                  <TableCell>
                    <Link
                      href={`/pegawai/${p.pegawai.id}`}
                      className="font-medium text-primary hover:underline"
                    >
                      {p.pegawai.namaLengkap}
                    </Link>
                    <div className="text-xs text-muted-foreground">
                      {p.pegawai.nip}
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
        <TablePagination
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
