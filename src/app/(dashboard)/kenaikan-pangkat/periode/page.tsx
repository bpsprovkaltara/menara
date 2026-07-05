import { prisma } from "@/infrastructure/database/prisma/client";
import { requirePageRole } from "@/shared/lib/authz";
import { AppRole } from "@/generated/prisma/client";
import { NAMA_BULAN } from "@/shared/utils/pak";
import {
  StatusBadge,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@bpsprovkaltara/design-system";
import { PageHeader } from "@/components/ui/page-header";
import { LinkButton } from "@/components/ui/link-button";
import { SectionCard } from "@/components/ui/section-card";
import { TableEmpty } from "@/components/ui/table-empty";
import { ListPagination } from "@/components/ui/list-pagination";
import {
  buildPageHref,
  getPageSkip,
  parsePageParam,
} from "@/shared/utils/pagination";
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
  await requirePageRole([AppRole.SUPER_ADMIN, AppRole.ADMIN]);

  const sp = await searchParams;
  const page = parsePageParam(sp.page);

  const [periodes, total] = await Promise.all([
    prisma.periodeKenaikanPangkat.findMany({
      orderBy: [{ tahun: "asc" }, { tanggalEfektif: "asc" }],
      skip: getPageSkip(page, PAGE_SIZE),
      take: PAGE_SIZE,
    }),
    prisma.periodeKenaikanPangkat.count(),
  ]);
  const pageHref = (target: number) =>
    buildPageHref("/kenaikan-pangkat/periode", { page: String(page) }, "page", target);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Master Periode Kenaikan Pangkat"
        description="Kelola daftar periode usulan kenaikan pangkat. Sistem akan memetakan bulan memenuhi AK ke periode terdekat berikutnya."
        action={
          <div className="flex items-center gap-2">
            <LinkButton variant="outline" href="/kenaikan-pangkat">
              ← Kenaikan Pangkat
            </LinkButton>
            <TambahPeriodeDialog />
          </div>
        }
      />

      <SectionCard title={`Daftar Periode (${total})`} noPadding>
        <div className="overflow-x-auto">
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
        </div>
        <ListPagination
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
