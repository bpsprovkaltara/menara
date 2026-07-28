import Link from "next/link";
import { Activity, AlertTriangle, CheckCircle2, SearchX } from "lucide-react";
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
  Card,
  StatusBadge,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@bpsprovkaltara/design-system";
import { BackLink } from "@/components/ui/back-link";
import { LinkButton } from "@bpsprovkaltara/design-system";
import { TablePagination } from "@bpsprovkaltara/design-system";
import { PageHeader } from "@bpsprovkaltara/design-system";
import { StatCard } from "@/components/ui/stat-card";
import { TableEmpty } from "@bpsprovkaltara/design-system";
import { KesehatanDataFilterBar } from "./kesehatan-data-filter-bar";

const PAGE_SIZE = 20;
const MODUL_OPTIONS: Array<{ value: ModulKesehatanData; label: string }> = [
  { value: "MASTER", label: "Master" },
  { value: "ABK", label: "ABK" },
  { value: "PAK", label: "PAK" },
  { value: "MUTASI_TB", label: "Mutasi/TB" },
  { value: "AKUN", label: "Akun" },
];
const STATUS_OPTIONS: Array<{ value: StatusKesehatanData; label: string }> = [
  { value: "SIAP", label: "Siap" },
  { value: "PERLU_DATA", label: "Perlu Data" },
  { value: "PERLU_AKSI", label: "Perlu Aksi" },
];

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

function hrefWith(
  base: string,
  current: Record<string, string | string[] | undefined>,
  patch: Record<string, string | undefined>
) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(current)) {
    if (typeof value === "string" && value.trim()) params.set(key, value);
  }
  for (const [key, value] of Object.entries(patch)) {
    if (value) params.set(key, value);
    else params.delete(key);
  }
  params.delete("page");
  const query = params.toString();
  return query ? `${base}?${query}` : base;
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

  return (
    <div className="space-y-6">
      <BackLink href="/pegawai" label="Pegawai" />
      <PageHeader
        titleClassName="font-display"
        title="Status Data Kepegawaian"
        description={`Kelengkapan dan tindak lanjut data pegawai lintas modul untuk tahun ${tahun}.`}
      />

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        <StatCard
          title="Master Siap"
          value={readiness(result.summary.masterSiap)}
          helper={`${result.summary.masterSiap}/${result.summary.total} pegawai`}
          icon={<CheckCircle2 />}
          accent="brand"
        />
        <StatCard
          title="ABK Siap"
          value={readiness(result.summary.abkSiap)}
          helper={`${result.summary.abkSiap}/${result.summary.total} pegawai`}
          icon={<Activity />}
          accent="success"
        />
        <StatCard
          title="PAK Siap"
          value={readiness(result.summary.pakSiap)}
          helper={`${result.summary.pakSiap}/${result.summary.total} pegawai`}
          icon={<CheckCircle2 />}
          accent="info"
        />
        <StatCard
          title="Mutasi/TB Siap"
          value={readiness(result.summary.mutasiTbSiap)}
          helper={`${result.summary.mutasiTbSiap}/${result.summary.total} pegawai`}
          icon={<CheckCircle2 />}
          accent="accent"
        />
        <StatCard
          title="Akun Siap"
          value={readiness(result.summary.akunSiap)}
          helper={`${result.summary.akunSiap}/${result.summary.total} pegawai`}
          icon={<CheckCircle2 />}
          accent="warning"
        />
      </div>

      <KesehatanDataFilterBar satkerOptions={satkerOptions} />

      <Card className="rounded-2xl border-border-subtle p-4 shadow-elevation-1">
        <div className="flex flex-wrap gap-2">
          <LinkButton
            href={hrefWith("/pegawai/status-data", sp, {
              modul: undefined,
              status: undefined,
            })}
            variant={!modul && !status ? "default" : "outline"}
            size="xs"
          >
            Semua
          </LinkButton>
          {MODUL_OPTIONS.flatMap((m) =>
            STATUS_OPTIONS.map((s) => (
              <LinkButton
                key={`${m.value}-${s.value}`}
                href={hrefWith("/pegawai/status-data", sp, {
                  modul: m.value,
                  status: s.value,
                })}
                variant={modul === m.value && status === s.value ? "default" : "outline"}
                size="xs"
              >
                {m.label}: {s.label}
              </LinkButton>
            ))
          )}
        </div>
      </Card>

      <Card className="overflow-x-auto rounded-2xl border-border-subtle p-0 shadow-elevation-1">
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
      </Card>

      <TablePagination

        hideWhenSinglePage
        page={result.pagination.page}
        total={result.pagination.total}
        pageSize={result.pagination.limit}
        hrefForPage={pageHref}
      />
    </div>
  );
}
