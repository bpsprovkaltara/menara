import Link from "next/link";
import { AlertTriangle, SearchX } from "lucide-react";
import { prisma } from "@/infrastructure/database/prisma/client";
import { resolveStatusDataKepegawaianUseCase } from "@/application/composition/pegawai";
import { AppRole } from "@/generated/prisma/client";
import { requirePageRole } from "@/shared/lib/authz";
import { unwrap } from "@/interface-adapters/http/unwrap";
import {
  type ModulKesehatanData,
  type StatusKesehatanData,
} from "@/core/use-cases/pegawai/KesehatanDataPegawai";
import {
  StatusBadge,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@bpsprovkaltara/design-system";
import { TablePagination } from "@bpsprovkaltara/design-system";
import { PageHeader } from "@bpsprovkaltara/design-system";
import { TableEmpty } from "@bpsprovkaltara/design-system";
import { DataTableCard } from "@/components/ui/data-table-card";
import { KesehatanDataFilterBar } from "./kesehatan-data-filter-bar";
import { MODUL_OPTIONS, STATUS_OPTIONS } from "./kesehatan-data-options";

const PAGE_SIZE = 20;

function pickStr(value: string | string[] | undefined): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function pickModul(value: string | undefined): ModulKesehatanData | undefined {
  return MODUL_OPTIONS.some((option) => option.value === value)
    ? (value as ModulKesehatanData)
    : undefined;
}

function pickStatus(value: string | undefined): StatusKesehatanData | undefined {
  return STATUS_OPTIONS.some((option) => option.value === value)
    ? (value as StatusKesehatanData)
    : undefined;
}

function statusBadge(status: StatusKesehatanData) {
  if (status === "SIAP") return <StatusBadge variant="approved">Siap</StatusBadge>;
  if (status === "PERLU_AKSI") {
    return <StatusBadge variant="destructive">Perlu Aksi</StatusBadge>;
  }
  return <StatusBadge variant="secondary">Perlu Data</StatusBadge>;
}

export default async function StatusDataKepegawaianPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  await requirePageRole([AppRole.SUPER_ADMIN, AppRole.ADMIN]);
  const sp = await searchParams;
  const tahunSekarang = new Date().getFullYear();
  const rawTahun = Number(pickStr(sp.tahun) ?? tahunSekarang);
  const tahun =
    Number.isInteger(rawTahun) && rawTahun >= 2000 && rawTahun <= 2200
      ? rawTahun
      : tahunSekarang;
  const page = Math.max(1, Number(pickStr(sp.page) ?? "1") || 1);
  const search = pickStr(sp.search);
  const satkerId = pickStr(sp.satkerId);
  const modul = pickModul(pickStr(sp.modul));
  const status = pickStatus(pickStr(sp.status));

  const [result, satkerOptions] = await Promise.all([
    resolveStatusDataKepegawaianUseCase()
      .execute({
        tahun,
        search,
        satkerId,
        modul,
        status,
        page,
        limit: PAGE_SIZE,
      })
      .then(unwrap),
    prisma.unitKerja.findMany({
      where: { deletedAt: null, kodeBps: { not: null } },
      select: { id: true, name: true, kodeBps: true },
      orderBy: { kodeBps: "asc" },
    }),
  ]);

  const pageHref = (target: number) => {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(sp)) {
      if (typeof value === "string" && value.trim()) params.set(key, value);
    }
    params.set("page", String(target));
    return `/pegawai/status-data?${params.toString()}`;
  };

  const readiness = (ready: number) =>
    result.summary.total > 0
      ? `${Math.round((ready / result.summary.total) * 100)}%`
      : "0%";

  const summary = [
    { label: "Master siap", value: readiness(result.summary.masterSiap) },
    { label: "ABK siap", value: readiness(result.summary.abkSiap) },
    { label: "PAK siap", value: readiness(result.summary.pakSiap) },
    { label: "Mutasi/TB siap", value: readiness(result.summary.mutasiTbSiap) },
    { label: "Akun siap", value: readiness(result.summary.akunSiap) },
    { label: "Total", value: `${result.summary.total} pegawai` },
  ];

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <PageHeader
          titleClassName="font-display"
          title="Status Data Kepegawaian"
          description={`Kelengkapan dan tindak lanjut data pegawai lintas modul untuk tahun ${tahun}.`}
        />

        <KesehatanDataFilterBar satkerOptions={satkerOptions} />
      </div>

      <DataTableCard
        summary={summary}
        footer={
          <TablePagination
            hideWhenSinglePage
            page={result.pagination.page}
            total={result.pagination.total}
            pageSize={result.pagination.limit}
            hrefForPage={pageHref}
          />
        }
      >
        <Table className="table-polished">
          <TableHeader>
            <TableRow>
              <TableHead>Pegawai</TableHead>
              <TableHead>Satker</TableHead>
              <TableHead>Master</TableHead>
              <TableHead>ABK</TableHead>
              <TableHead>PAK</TableHead>
              <TableHead>Mutasi/TB</TableHead>
              <TableHead>Akun</TableHead>
              {/* Tanpa kolom Aksi: 8 kolom sudah melewati lebar viewport, jadi
                  tombol detail cuma akan mendarat di zona yang harus di-scroll
                  horizontal dulu. Navigasi ke detail lewat link nama. */}
              <TableHead>Isu Utama</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {result.rows.length === 0 && (
              <TableEmpty
                colSpan={8}
                icon={SearchX}
                title="Tidak ada pegawai pada filter ini"
              />
            )}
            {result.rows.map((row) => (
              <TableRow key={row.pegawaiId}>
                <TableCell>
                  <Link
                    href={`/pegawai/${row.pegawaiId}`}
                    className="font-medium text-primary hover:underline"
                  >
                    {row.namaLengkap}
                  </Link>
                  <div className="text-xs text-muted-foreground">{row.nip}</div>
                </TableCell>
                <TableCell className="text-muted-foreground">
                  {row.satkerNama}
                </TableCell>
                <TableCell>{statusBadge(row.masterStatus)}</TableCell>
                <TableCell>
                  <Link href="/perencanaan/peta-jabatan">
                    {statusBadge(row.abkStatus)}
                  </Link>
                </TableCell>
                <TableCell>
                  <Link href={`/kenaikan-pangkat/pegawai/${row.pegawaiId}`}>
                    {statusBadge(row.pakStatus)}
                  </Link>
                </TableCell>
                <TableCell>
                  <Link href={`/mutasi/pegawai/${row.pegawaiId}`}>
                    {statusBadge(row.mutasiTbStatus)}
                  </Link>
                </TableCell>
                <TableCell>
                  <Link href={`/pegawai/${row.pegawaiId}#akses-akun`}>
                    {statusBadge(row.akunStatus)}
                  </Link>
                </TableCell>
                <TableCell className="min-w-64">
                  {row.issues.length === 0 ? (
                    <span className="text-xs text-muted-foreground">Tidak ada</span>
                  ) : (
                    <div className="flex items-start gap-2 text-xs text-muted-foreground">
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warning" />
                      <span>{row.issues[0].message}</span>
                    </div>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </DataTableCard>
    </div>
  );
}
