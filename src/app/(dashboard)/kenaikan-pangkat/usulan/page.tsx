import { prisma } from "@/infrastructure/database/prisma/client";
import { requirePageRole } from "@/shared/lib/authz";
import { AppRole, StatusUsulan } from "@/generated/prisma/client";
import {
  StatusBadge,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@bpsprovkaltara/design-system";
import { PageHeader } from "@bpsprovkaltara/design-system";
import { BackLink } from "@/components/ui/back-link";
import { SectionCard } from "@/components/ui/section-card";
import { StatCard } from "@/components/ui/stat-card";
import { TableEmpty } from "@bpsprovkaltara/design-system";
import { TablePagination } from "@bpsprovkaltara/design-system";
import { SearchX, ClipboardList, Send, CheckCircle2, AlertTriangle } from "lucide-react";
import {
  buildPageHref,
  getPageSkip,
  parsePageParam,
} from "@/shared/utils/pagination";
import { StatusChips } from "./status-chips";
import { BadgeTooltip } from "@/components/ui/badge-tooltip";
import {
  statusUsulanVariant,
  statusUsulanLabel,
  statusUsulanDescription,
  statusDokumenVariant,
  statusUjiKompetensiVariant,
} from "./status-variants";
import {
  DeleteUsulanButton,
  EditUsulanDialog,
  UbahStatusDialog,
} from "./usulan-actions";

const PAGE_SIZE = 20;

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

function fmtDate(d: Date): string {
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(d);
}


export default async function UsulanKenaikanPangkatPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  await requirePageRole([AppRole.SUPER_ADMIN, AppRole.ADMIN]);

  const sp = await searchParams;
  const statusFilter =
    typeof sp.status === "string" && sp.status ? sp.status : undefined;
  const page = parsePageParam(sp.page);
  const where = { ...(statusFilter && { statusUsulan: statusFilter as never }) };

  const [usulan, total, periodes, golongan, statusCount] = await Promise.all([
    prisma.usulanKenaikanPangkat.findMany({
      where,
      include: {
        pegawai: { select: { namaLengkap: true, nip: true } },
        golonganAwal: { select: { kode: true } },
        golonganTujuan: { select: { kode: true } },
        periode: { select: { nama: true } },
      },
      orderBy: { createdAt: "desc" },
      skip: getPageSkip(page, PAGE_SIZE),
      take: PAGE_SIZE,
    }),
    prisma.usulanKenaikanPangkat.count({ where }),
    prisma.periodeKenaikanPangkat.findMany({
      where: { aktif: true },
      orderBy: { tanggalEfektif: "asc" },
      select: { id: true, nama: true },
    }),
    prisma.golongan.findMany({
      orderBy: { batasBawah: "asc" },
      select: { id: true, kode: true },
    }),
    prisma.usulanKenaikanPangkat.groupBy({
      by: ["statusUsulan"],
      _count: true,
    }),
  ]);
  const pageHref = (target: number) =>
    buildPageHref(
      "/kenaikan-pangkat/usulan",
      { status: statusFilter, page: String(page) },
      "page",
      target
    );

  const countByStatus = (status: StatusUsulan) =>
    statusCount.find((s) => s.statusUsulan === status)?._count ?? 0;
  const totalUsulan = statusCount.reduce((sum, s) => sum + s._count, 0);
  const totalSiapUsul = countByStatus(StatusUsulan.SIAP_USUL);
  const totalDiusulkan = countByStatus(StatusUsulan.DIUSULKAN);
  const totalDraftDitolak =
    countByStatus(StatusUsulan.DRAFT) + countByStatus(StatusUsulan.DITOLAK);

  return (
    <div className="space-y-6">
      <BackLink href="/kenaikan-pangkat" label="Kenaikan Pangkat" />
      <PageHeader
          titleClassName="font-display"
        title="Usulan Kenaikan Pangkat"
        description={`Kelola workflow usulan kenaikan pangkat dari draft hingga diusulkan — ${total} usulan.`}
      />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard
          title="Total Usulan"
          value={String(totalUsulan)}
          icon={<ClipboardList />}
          accent="brand"
        />
        <StatCard
          title="Siap Usul"
          value={String(totalSiapUsul)}
          icon={<Send />}
          accent="info"
        />
        <StatCard
          title="Diusulkan"
          value={String(totalDiusulkan)}
          icon={<CheckCircle2 />}
          accent="success"
        />
        <StatCard
          title="Draft / Ditolak"
          value={String(totalDraftDitolak)}
          icon={<AlertTriangle />}
          accent="warning"
        />
      </div>

      <StatusChips statusAktif={statusFilter} counts={statusCount} />

      <SectionCard noPadding>
        <div className="overflow-x-auto">
        <Table className="table-polished">
            <TableHeader>
              <TableRow>
                <TableHead>Pegawai</TableHead>
                <TableHead>Gol. Awal → Tujuan</TableHead>
                <TableHead>AK Saat Usul / AK</TableHead>
                <TableHead>Dokumen</TableHead>
                <TableHead>Uji Kompetensi</TableHead>
                <TableHead>Status Usulan</TableHead>
                <TableHead className="hidden lg:table-cell">Periode / Dibuat</TableHead>
                <TableHead className="text-right">Aksi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {usulan.length === 0 && (
                <TableEmpty
                  colSpan={8}
                  icon={statusFilter ? SearchX : undefined}
                  title="Belum ada usulan"
                  description={
                    statusFilter
                      ? `Tidak ada usulan dengan status ${statusUsulanLabel(statusFilter as never)}. Coba status lain atau reset filter.`
                      : "Buat usulan dari halaman PAK pegawai yang sudah memenuhi syarat."
                  }
                />
              )}
              {usulan.map((u) => (
                <TableRow key={u.id}>
                  <TableCell>
                    <div className="font-medium">{u.pegawai.namaLengkap}</div>
                    <div className="text-xs text-muted-foreground">{u.pegawai.nip}</div>
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {u.golonganAwal?.kode ?? "—"} → {u.golonganTujuan?.kode ?? "—"}
                  </TableCell>
                  <TableCell>
                    <div className="font-medium">{u.akSaatUsul.toFixed(3)}</div>
                    <StatusBadge variant={u.statusAk ? "approved" : "pending"} className="mt-0.5">
                      {u.statusAk ? "Memenuhi" : "Belum"}
                    </StatusBadge>
                  </TableCell>
                  <TableCell>
                    <StatusBadge variant={statusDokumenVariant(u.statusDokumen)}>
                      {u.statusDokumen === "LENGKAP" ? "Lengkap" : "Belum Lengkap"}
                    </StatusBadge>
                  </TableCell>
                  <TableCell>
                    <StatusBadge variant={statusUjiKompetensiVariant(u.statusUjiKompetensi)}>
                      {u.statusUjiKompetensi === "TIDAK_PERLU"
                        ? "Tdk Perlu"
                        : u.statusUjiKompetensi === "PERLU"
                        ? "Perlu"
                        : "Lulus"}
                    </StatusBadge>
                  </TableCell>
                  <TableCell>
                    <BadgeTooltip content={statusUsulanDescription(u.statusUsulan)}>
                      <StatusBadge variant={statusUsulanVariant(u.statusUsulan)}>
                        {statusUsulanLabel(u.statusUsulan)}
                      </StatusBadge>
                    </BadgeTooltip>
                  </TableCell>
                  <TableCell className="hidden text-xs text-muted-foreground lg:table-cell">
                    <div>{u.periode?.nama ?? "—"}</div>
                    <div>{fmtDate(u.createdAt)}</div>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-3">
                      <EditUsulanDialog
                        id={u.id}
                        defaultValues={{
                          periodeId: u.periodeId,
                          golonganAwalId: u.golonganAwalId,
                          golonganTujuanId: u.golonganTujuanId,
                          akSaatUsul: u.akSaatUsul,
                          statusAk: u.statusAk,
                          statusDokumen: u.statusDokumen,
                          statusUjiKompetensi: u.statusUjiKompetensi,
                          catatanVerifikator: u.catatanVerifikator,
                        }}
                        periodeOptions={periodes}
                        golonganOptions={golongan}
                      />
                      <UbahStatusDialog id={u.id} currentStatus={u.statusUsulan} />
                      <DeleteUsulanButton id={u.id} />
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
        </Table>
        </div>
        <TablePagination
            hideWhenSinglePage
          page={page}
          total={total}
          pageSize={PAGE_SIZE}
          hrefForPage={pageHref}
          className="border-t px-6 py-4 flex items-center justify-between gap-3 text-sm"
        />
      </SectionCard>
    </div>
  );
}
