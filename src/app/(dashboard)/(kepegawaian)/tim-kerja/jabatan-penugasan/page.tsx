import { requirePageRole } from "@/shared/lib/authz";
import { HR_READ_ROLES } from "@/shared/lib/roles";
import { unwrap } from "@/interface-adapters/http/unwrap";
import { resolveListJabatanPenugasanUseCase } from "@/application/composition/jabatan-penugasan";
import { PageHeader } from "@/presentation/components/ui/page-header";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/presentation/components/ui/table";
import { TableEmpty } from "@/presentation/components/ui/table-empty";
import { Tags } from "lucide-react";
import { JabatanPenugasanFormSheet } from "./jabatan-penugasan-form-drawer";
import { JabatanPenugasanDeleteButton } from "./jabatan-penugasan-row-actions";

export default async function JabatanPenugasanPage() {
  await requirePageRole(HR_READ_ROLES);

  const rows = unwrap(
    await resolveListJabatanPenugasanUseCase().execute({})
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Jabatan Penugasan"
        description={`${rows.length} jabatan terdaftar`}
        action={<JabatanPenugasanFormSheet />}
      />

      <Table className="table-polished">
        <TableHeader>
          <TableRow>
            <TableHead>Kode</TableHead>
            <TableHead>Nama</TableHead>
            <TableHead>Deskripsi</TableHead>
            <TableHead>Urutan</TableHead>
            <TableHead className="text-right">Aksi</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.length === 0 && (
            <TableEmpty
              colSpan={5}
              icon={Tags}
              title="Belum ada jabatan penugasan"
              description="Tambah jabatan pertama (mis. KETUA, PPK)."
            />
          )}
          {rows.map((f) => (
            <TableRow key={f.id}>
              <TableCell className="font-mono text-xs">{f.kode}</TableCell>
              <TableCell className="font-medium">{f.nama}</TableCell>
              <TableCell className="text-muted-foreground">{f.deskripsi ?? "—"}</TableCell>
              <TableCell className="text-muted-foreground">{f.sortOrder}</TableCell>
              <TableCell className="text-right">
                <div className="flex justify-end gap-1">
                  <JabatanPenugasanFormSheet
                    row={{
                      id: f.id,
                      kode: f.kode,
                      nama: f.nama,
                      deskripsi: f.deskripsi,
                      sortOrder: f.sortOrder,
                    }}
                  />
                  <JabatanPenugasanDeleteButton
                    row={{
                      id: f.id,
                      kode: f.kode,
                      nama: f.nama,
                      deskripsi: f.deskripsi,
                      sortOrder: f.sortOrder,
                    }}
                  />
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
