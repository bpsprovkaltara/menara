import { prisma } from "@/infrastructure/database/prisma/client";
import { requirePageRole } from "@/shared/lib/authz";
import { AdminRole } from "@/generated/prisma/client";
import { NAMA_BULAN } from "@/shared/utils/pak";
import {
  Card,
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
import { PageHeader } from "@/components/ui/page-header";
import { LinkButton } from "@/components/ui/link-button";
import { TableEmpty } from "@/components/ui/table-empty";
import {
  TambahPeriodeDialog,
  EditPeriodeDialog,
  DeletePeriodeButton,
} from "./periode-actions";

function fmtDate(d: Date): string {
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(d);
}

export default async function PeriodeKenaikanPangkatPage() {
  await requirePageRole([AdminRole.SUPER_ADMIN, AdminRole.HR_ADMIN]);

  const periodes = await prisma.periodeKenaikanPangkat.findMany({
    orderBy: [{ tahun: "asc" }, { tanggalEfektif: "asc" }],
  });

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

      <Card className="overflow-x-auto rounded-2xl border-border-subtle p-0 shadow-elevation-1">
        <CardHeader>
          <CardTitle className="text-sm">
            Daftar Periode ({periodes.length})
          </CardTitle>
        </CardHeader>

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
      </Card>
    </div>
  );
}
