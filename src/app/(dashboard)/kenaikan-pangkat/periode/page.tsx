import { requirePageRole } from "@/shared/lib/authz";
import { HR_READ_ROLES } from "@/shared/lib/roles";
import { unwrap } from "@/interface-adapters/http/unwrap";
import { resolveListPeriodeKenaikanPangkatUseCase } from "@/application/composition/periode-kp";
import { NAMA_BULAN } from "@/shared/utils/pak";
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
import { TableEmpty } from "@/presentation/components/ui/table-empty";

import {
  buildPageHref,
  getPageSkip,
  parsePageParam,
} from "@/shared/utils/pagination";
import { AppTablePagination } from "@/presentation/lib/ds-link";
import {
  TambahPeriodeDialog,
  EditPeriodeDialog,
  DeletePeriodeButton,
} from "./periode-actions";

const PAGE_SIZE = 20;

function fmtDate(d: Date): string {
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(d);
}

export default async function PeriodeKenaikanPangkatPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  await requirePageRole(HR_READ_ROLES);

  const sp = await searchParams;
  const page = parsePageParam(sp.page);

  // Master periode kecil — ambil semua dari use case lalu iris di server.
  const semuaPeriode = unwrap(
    await resolveListPeriodeKenaikanPangkatUseCase().execute({})
  );
  const total = semuaPeriode.length;
  const periodes = semuaPeriode.slice(
    getPageSkip(page, PAGE_SIZE),
    getPageSkip(page, PAGE_SIZE) + PAGE_SIZE
  );
  const pageHref = (target: number) =>
    buildPageHref("/kenaikan-pangkat/periode", { page: String(page) }, "page", target);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Master Periode Kenaikan Pangkat"
        description="Kelola daftar periode usulan kenaikan pangkat. Sistem akan memetakan bulan memenuhi AK ke periode terdekat berikutnya."
        action={<TambahPeriodeDialog />}
      />

      <DataTableCard
        title={`Daftar Periode (${total})`}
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
                <TableHead>Tahun</TableHead>
                <TableHead>Nama Periode</TableHead>
                <TableHead>Bulan</TableHead>
                <TableHead>Tanggal Efektif</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Catatan</TableHead>
                <TableHead className="text-right">Aksi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {periodes.length === 0 && (
                <TableEmpty
                  colSpan={7}
                  title="Belum ada periode"
                  description="Tambah periode pertama melalui tombol di atas."
                />
              )}
              {periodes.map((p) => {
                const bulan = p.tanggalEfektif.getMonth() + 1;
                // tanggalEfektif is a Date object; format for the form default value
                const tanggalStr = p.tanggalEfektif.toISOString().slice(0, 10);
                return (
                  <TableRow key={p.id}>
                    <TableCell className="font-medium">{p.tahun}</TableCell>
                    <TableCell>{p.nama}</TableCell>
                    <TableCell>{NAMA_BULAN[bulan]}</TableCell>
                    <TableCell className="text-muted-foreground">
                      {fmtDate(p.tanggalEfektif)}
                    </TableCell>
                    <TableCell>
                      {p.aktif ? (
                        <StatusBadge variant="approved">Aktif</StatusBadge>
                      ) : (
                        <StatusBadge variant="destructive">Nonaktif</StatusBadge>
                      )}
                    </TableCell>
                    <TableCell className="text-muted-foreground text-xs">
                      {p.catatan ?? "-"}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-3">
                        <EditPeriodeDialog
                          id={p.id}
                          tahun={p.tahun}
                          nama={p.nama}
                          tanggalEfektif={tanggalStr}
                          aktif={p.aktif}
                          catatan={p.catatan}
                        />
                        <DeletePeriodeButton id={p.id} />
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
        </Table>
      </DataTableCard>
    </div>
  );
}
