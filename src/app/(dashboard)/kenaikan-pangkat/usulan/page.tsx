import { requirePageRole } from "@/shared/lib/authz";
import { HR_READ_ROLES } from "@/shared/lib/roles";
import { unwrap } from "@/interface-adapters/http/unwrap";
import { resolveGetUsulanPageDataUseCase } from "@/application/composition/usulan-kp";
import { StatusUsulan } from "@/generated/prisma/enums";
import { StatusBadge } from "@/presentation/components/ui/status-badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/presentation/components/ui/table";
import { PageHeader } from "@/presentation/components/ui/page-header";
import {
  DataTableCard,
} from "@/presentation/components/patterns/data-table-card";
import { FilterChips } from "@/presentation/components/patterns/filter-chips";
import { TableEmpty } from "@/presentation/components/ui/table-empty";

import { SearchX } from "lucide-react";
import {
  buildPageHref,
  getPageSkip,
  parsePageParam,
} from "@/shared/utils/pagination";
import { STATUS_FILTER_OPTIONS } from "./status-options";
import { BadgeTooltip } from "@/presentation/components/ui/badge-tooltip";
import {
  statusUsulanVariant,
  statusUsulanLabel,
  statusUsulanDescription,
  statusDokumenVariant,
  statusUjiKompetensiVariant,
} from "./status-variants";
import { AppTablePagination, renderNavLink } from "@/presentation/lib/ds-link";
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
  const session = await requirePageRole(HR_READ_ROLES);

  const sp = await searchParams;
  const statusFilter =
    typeof sp.status === "string" && sp.status ? sp.status : undefined;
  const page = parsePageParam(sp.page);
  const data = unwrap(
    await resolveGetUsulanPageDataUseCase().execute({
      ...(statusFilter && { statusUsulan: statusFilter as never }),
      skip: getPageSkip(page, PAGE_SIZE),
      take: PAGE_SIZE,
      actorRole: session.user.role,
    })
  );
  const { rows: usulan, total, countByStatus: statusCount, periodeAktif: periodes, golongan } = data;
  const pageHref = (target: number) =>
    buildPageHref(
      "/kenaikan-pangkat/usulan",
      { status: statusFilter, page: String(page) },
      "page",
      target
    );

  const countByStatus = (status: StatusUsulan) =>
    statusCount.find((s) => s.statusUsulan === status)?.count ?? 0;
  const totalUsulan = statusCount.reduce((sum, s) => sum + s.count, 0);
  const totalSiapUsul = countByStatus(StatusUsulan.SIAP_USUL);
  const totalDiusulkan = countByStatus(StatusUsulan.DIUSULKAN);
  const totalDraftDitolak =
    countByStatus(StatusUsulan.DRAFT) + countByStatus(StatusUsulan.DITOLAK);

  const summary = [
    { label: "Total usulan", value: totalUsulan },
    { label: "Siap usul", value: totalSiapUsul },
    { label: "Diusulkan", value: totalDiusulkan },
    { label: "Draft / ditolak", value: totalDraftDitolak },
  ];

  const statusChipItems = STATUS_FILTER_OPTIONS.map((opt) => {
    const n = opt.value
      ? statusCount.find((s) => s.statusUsulan === opt.value)?.count
      : totalUsulan;
    return {
      href: opt.value
        ? `/kenaikan-pangkat/usulan?status=${opt.value}`
        : "/kenaikan-pangkat/usulan",
      label: n != null ? `${opt.label} (${n})` : opt.label,
      active: statusFilter === (opt.value || undefined),
    };
  });

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <PageHeader
          title="Usulan Kenaikan Pangkat"
          description={`Kelola workflow usulan kenaikan pangkat dari draft hingga diusulkan — ${total} usulan.`}
        />

        <FilterChips renderLink={renderNavLink} label="Filter Status" showLabel items={statusChipItems} />
      </div>

      <DataTableCard
        summary={summary}
        footer={
          <AppTablePagination
            hideWhenSinglePage
            page={page}
            total={total}
            pageSize={PAGE_SIZE}
            hrefForPage={pageHref}
          />
        }
      >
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
                    <UbahStatusDialog
                      id={u.id}
                      transitions={u.allowedTransitions.map((s) => ({
                        value: s,
                        label: statusUsulanLabel(s),
                      }))}
                    />
                    <DeleteUsulanButton id={u.id} />
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </DataTableCard>
    </div>
  );
}
