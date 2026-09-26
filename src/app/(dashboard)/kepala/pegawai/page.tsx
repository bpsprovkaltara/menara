import { requirePageRole, resolveUnitScopeForSession } from "@/shared/lib/authz";
import { AppRole } from "@/generated/prisma/enums";
import { resolveListPegawaiUseCase, resolveOpsiSatkerUseCase } from "@/application/composition/pegawai";
import { STATUS_LABELS } from "@/shared/constants";
import { unwrap } from "@/interface-adapters/http/unwrap";
import { StatusBadge, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@bpsprovkaltara/design-system";
import { PageHeader } from "@bpsprovkaltara/design-system";
import { DataTableCard } from "@bpsprovkaltara/design-system";

import { TableEmpty } from "@bpsprovkaltara/design-system";
import { parsePageParam } from "@/shared/utils/pagination";
import { KepalaScopeEmptyState } from "../scope-empty-state";
import { AppTablePagination } from "@/presentation/lib/ds-link";

const PAGE_SIZE = 20;

export default async function KepalaPegawaiPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const session = await requirePageRole([AppRole.KEPALA]);
  const unitKerjaIds = await resolveUnitScopeForSession(session);
  const sp = await searchParams;
  const page = parsePageParam(sp.page);

  // `null` = bukan KEPALA (tak seharusnya tercapai di balik requirePageRole);
  // `[]` = KEPALA tanpa unit. Keduanya tampilkan empty-state, bukan layar kosong.
  if (unitKerjaIds === null || unitKerjaIds.length === 0) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Pegawai Unit Saya"
          description="Daftar pegawai di unit kerja yang Anda pimpin."
        />
        <KepalaScopeEmptyState />
      </div>
    );
  }

  const [{ data: rows, total }, opsiSatker] = await Promise.all([
    resolveListPegawaiUseCase()
      .execute({ unitKerjaIds, page, limit: PAGE_SIZE })
      .then(unwrap),
    resolveOpsiSatkerUseCase().execute(unitKerjaIds).then(unwrap),
  ]);
  const unitNama = new Map(opsiSatker.satker.map((u) => [u.id, u.nama]));

  const pageHref = (target: number) => `/kepala/pegawai?page=${target}`;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Pegawai Unit Saya"
        description={`${total} pegawai di unit kerja yang Anda pimpin.`}
      />

      <DataTableCard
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
              <TableHead>Nama</TableHead>
              <TableHead>Jabatan</TableHead>
              <TableHead>Unit Kerja</TableHead>
              <TableHead>Gol.</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 && (
              <TableEmpty
                colSpan={5}
                title="Belum ada pegawai"
                description="Tidak ada pegawai terdaftar di unit kerja yang Anda pimpin."
              />
            )}
            {rows.map((p) => (
              <TableRow key={p.id}>
                <TableCell>
                  <div className="font-medium">{p.namaLengkap}</div>
                  <div className="text-xs text-muted-foreground">{p.nip}</div>
                </TableCell>
                <TableCell>{p.jabatan}</TableCell>
                <TableCell className="text-muted-foreground">
                  {unitNama.get(p.unitKerjaId) ?? "—"}
                </TableCell>
                <TableCell className="text-muted-foreground">
                  {p.golongan}
                </TableCell>
                <TableCell>
                  <StatusBadge variant="secondary">
                    {STATUS_LABELS[p.status]}
                  </StatusBadge>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </DataTableCard>
    </div>
  );
}
