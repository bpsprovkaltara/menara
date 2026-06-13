import Link from "next/link";
import { notFound } from "next/navigation";
import { Plus, Briefcase } from "lucide-react";
import { prisma } from "@/infrastructure/database/prisma/client";
import { countExistingAktualByFormasi } from "@/core/use-cases/abk/effective-assignment";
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
import { AdminRole } from "@/generated/prisma/client";
import {
  DeleteFormasiButton,
  DeletePenugasanButton,
  TutupPenugasanButton,
} from "./inline-buttons";
import {
  Card,
  CardContent,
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
import { LinkButton } from "@/components/ui/link-button";
import { DetailHero } from "@/components/ui/detail-hero";
import { ListPagination } from "@/components/ui/list-pagination";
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
    AdminRole.SUPER_ADMIN,
    AdminRole.HR_ADMIN,
    AdminRole.HR_VIEWER,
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
    jenjang,
    rekomendasi,
  ] = await Promise.all([
    prisma.formasiJabatan.findFirst({
      where: { id, deletedAt: null },
      include: {
        satker: { select: { name: true, kodeBps: true } },
        jenjangJabatan: { select: { nama: true } },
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
      where: { formasiJabatanId: id },
      select: {
        formasiJabatanId: true,
        tglMulai: true,
        tglSelesai: true,
        pegawai: { select: { status: true, deletedAt: true } },
      },
    }),
    prisma.penugasanJabatan.count({ where: { formasiJabatanId: id } }),
    prisma.unitKerja.findMany({
      where: { deletedAt: null, kodeBps: { not: null } },
      select: { id: true, name: true },
      orderBy: { kodeBps: "asc" },
    }),
    prisma.jenjangJabatan.findMany({
      select: { id: true, nama: true },
      orderBy: [{ kategori: "asc" }, { koefisienTahunan: "asc" }],
    }),
    new RekomendasiPenugasan(prisma).execute(id, 8).then(unwrap),
  ]);

  if (!formasi) notFound();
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

  return (
    <div className="space-y-6">
      <DetailHero
        backHref="/perencanaan/formasi"
        backLabel="Daftar Formasi"
        title={formasi.namaJabatan}
        icon={<Briefcase />}
        badges={
          <>
            <StatusBadge variant="secondary">
              {formasi.satker.name}
              {formasi.satker.kodeBps && ` (${formasi.satker.kodeBps})`}
            </StatusBadge>
            <StatusBadge variant="default">
              {JENIS_JABATAN_LABELS[formasi.jenisJabatan]}
            </StatusBadge>
            {formasi.jenjangJabatan && (
              <StatusBadge variant="outline">
                {formasi.jenjangJabatan.nama}
              </StatusBadge>
            )}
          </>
        }
      />

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-sm">Informasi Formasi</CardTitle>
          <FormasiEditDialog
            formasiId={formasi.id}
            satkerOptions={satker.map((s) => ({ id: s.id, nama: s.name }))}
            jenjangOptions={jenjang.map((j) => ({ id: j.id, nama: j.nama }))}
            defaults={{
              satkerId: formasi.satkerId,
              namaJabatan: formasi.namaJabatan,
              jenisJabatan: formasi.jenisJabatan,
              jenjangJabatanId: formasi.jenjangJabatanId,
            }}
          />
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            Ubah nama jabatan, satuan kerja, jenis, atau jenjang melalui tombol
            Edit.
          </p>
        </CardContent>
      </Card>

      <Card className="p-0">
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle className="text-sm">Kebutuhan per Tahun</CardTitle>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Selisih aktual = kebutuhan − pegawai aktif efektif tahun itu.
            </p>
          </div>
          <LinkButton
            variant="ghost"
            iconLeft={<Plus className="h-4 w-4" />}
            href={`/perencanaan/formasi/${formasi.id}/kebutuhan`}
          >
            Set Kebutuhan
          </LinkButton>
        </CardHeader>
        {totalKebutuhan === 0 ? (
          <p className="p-8 text-center text-sm text-muted-foreground">
            Belum ada angka kebutuhan tahunan.
          </p>
        ) : (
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
              {kebutuhan.map((k) => {
                const existingAktual =
                  countExistingAktualByFormasi(
                    penugasanAktual,
                    k.tahun
                  ).get(formasi.id) ?? 0;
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
        )}
        <ListPagination
          page={kebutuhanPage}
          total={totalKebutuhan}
          pageSize={PAGE_SIZE}
          hrefForPage={(target) => pageHref("kebutuhanPage", target)}
          className="border-t px-6 py-4 flex items-center justify-between gap-3 text-sm"
        />
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Rekonsiliasi Pegawai</CardTitle>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Kandidat aktif di satuan kerja yang sama dan belum punya penugasan
            aktif.
          </p>
        </CardHeader>
        <CardContent>
          <RekonsiliasiPegawaiPanel
            formasiId={formasi.id}
            candidates={rekomendasi}
          />
        </CardContent>
      </Card>

      <Card className="p-0">
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle className="text-sm">Penugasan Jabatan</CardTitle>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Pegawai yang menempati formasi ini.
            </p>
          </div>
          <LinkButton
            variant="ghost"
            iconLeft={<Plus className="h-4 w-4" />}
            href={`/perencanaan/formasi/${formasi.id}/penugasan`}
          >
            Tambah Penugasan
          </LinkButton>
        </CardHeader>
        {totalPenugasan === 0 ? (
          <p className="p-8 text-center text-sm text-muted-foreground">
            Belum ada penugasan.
          </p>
        ) : (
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
        )}
        <ListPagination
          page={penugasanPage}
          total={totalPenugasan}
          pageSize={PAGE_SIZE}
          hrefForPage={(target) => pageHref("penugasanPage", target)}
          className="border-t px-6 py-4 flex items-center justify-between gap-3 text-sm"
        />
      </Card>

      <Card className="border-destructive/40">
        <CardHeader>
          <CardTitle className="text-sm text-destructive">
            Zona Berbahaya
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="mb-3 text-xs text-muted-foreground">
            Menghapus formasi akan menonaktifkannya. Baris kebutuhan dan
            penugasan terkait juga ikut hilang dari laporan.
          </p>
          <DeleteFormasiButton formasiId={formasi.id} />
        </CardContent>
      </Card>
    </div>
  );
}
