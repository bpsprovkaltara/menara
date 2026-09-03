import { prisma } from "@/infrastructure/database/prisma/client";
import { AppRole } from "@/generated/prisma/enums";
import type { Prisma } from "@/generated/prisma/client";
import { requirePageRole } from "@/shared/lib/authz";
import { parsePageParam, getPageSkip } from "@/shared/utils/pagination";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@bpsprovkaltara/design-system";
import { PageHeader } from "@bpsprovkaltara/design-system";
import { DataTableCard } from "@/presentation/components/ui/data-table-card";
import { TablePagination } from "@bpsprovkaltara/design-system";
import { TableEmpty } from "@bpsprovkaltara/design-system";

const PAGE_SIZE = 30;

const AKSI_LABEL: Record<string, string> = {
  CREATE: "Tambah",
  UPDATE: "Ubah",
  DELETE: "Hapus",
  STATUS: "Status",
};

const ENTITAS_LABEL: Record<string, string> = {
  ak_bulanan: "AK Bulanan",
  usulan_kp: "Usulan KP",
  penetapan_pak: "Penetapan PAK",
  pak_import_batch: "Impor PAK",
  unit_kerja: "Unit Kerja",
  rekomendasi_kepala: "Rekomendasi Kepala",
  user_role: "Peran Pengguna",
};

function fmtDateTime(d: Date): string {
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(d);
}

export default async function LogAuditPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  await requirePageRole([AppRole.SUPER_ADMIN]);
  const sp = await searchParams;
  const page = parsePageParam(sp.page);
  const entity = typeof sp.entity === "string" ? sp.entity : undefined;
  const action = typeof sp.action === "string" ? sp.action : undefined;

  const where: Prisma.AuditLogWhereInput = {};
  if (entity) where.entity = entity;
  if (action) where.action = action as Prisma.AuditLogWhereInput["action"];

  const [rows, total] = await Promise.all([
    prisma.auditLog.findMany({
      where,
      orderBy: { occurredAt: "desc" },
      skip: getPageSkip(page, PAGE_SIZE),
      take: PAGE_SIZE,
    }),
    prisma.auditLog.count({ where }),
  ]);

  const actorIds = [...new Set(rows.map((r) => r.actorId).filter(Boolean))] as string[];
  const actors = actorIds.length
    ? await prisma.user.findMany({
        where: { id: { in: actorIds } },
        select: { id: true, name: true },
      })
    : [];
  const actorName = new Map(actors.map((a) => [a.id, a.name]));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Log Audit"
        description="Jejak perubahan seluruh entitas aplikasi."
      />

      <DataTableCard
        footer={
          <TablePagination
            hideWhenSinglePage
            page={page}
            total={total}
            pageSize={PAGE_SIZE}
            hrefForPage={(target) => `/sistem/audit?page=${target}`}
          />
        }
      >
        <Table className="table-polished">
          <TableHeader>
            <TableRow>
              <TableHead>Waktu</TableHead>
              <TableHead>Entitas</TableHead>
              <TableHead>Aksi</TableHead>
              <TableHead>Aktor</TableHead>
              <TableHead>Catatan</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 ? (
              <TableEmpty colSpan={5} title="Belum ada catatan audit." />
            ) : (
              rows.map((r) => (
                <TableRow key={r.id}>
                  <TableCell className="whitespace-nowrap text-muted-foreground">
                    {fmtDateTime(r.occurredAt)}
                  </TableCell>
                  <TableCell>{ENTITAS_LABEL[r.entity] ?? r.entity}</TableCell>
                  <TableCell>{AKSI_LABEL[r.action] ?? r.action}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {r.actorId ? actorName.get(r.actorId) ?? "—" : "Sistem"}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {r.catatan ?? "—"}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </DataTableCard>
    </div>
  );
}
