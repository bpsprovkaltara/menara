import { AppRole } from "@/generated/prisma/enums";
import { requirePageRole } from "@/shared/lib/authz";
import { resolveGetLogAuditPageUseCase } from "@/application/composition/sistem";
import { unwrap } from "@/interface-adapters/http/unwrap";
import { parsePageParam } from "@/shared/utils/pagination";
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

import { TableEmpty } from "@/presentation/components/ui/table-empty";
import { AppTablePagination } from "@/presentation/lib/ds-link";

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
  petugas_layanan: "Petugas Layanan",
  tiket: "Tiket Layanan",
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

  const { rows, total, actorNames } = unwrap(
    await resolveGetLogAuditPageUseCase().execute({
      ...(entity && { entity }),
      ...(action && { action }),
      page,
      pageSize: PAGE_SIZE,
    })
  );
  const actorName = actorNames;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Log Audit"
        description="Jejak perubahan seluruh entitas aplikasi."
      />

      <DataTableCard
        footer={
          <AppTablePagination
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
