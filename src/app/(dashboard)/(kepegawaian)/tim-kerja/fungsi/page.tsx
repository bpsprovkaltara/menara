import { prisma } from "@/infrastructure/database/prisma/client";
import { requirePageRole } from "@/shared/lib/authz";
import { AppRole } from "@/generated/prisma/client";
import {
  PageHeader,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@bpsprovkaltara/design-system";
import { TableEmpty } from "@bpsprovkaltara/design-system";
import { Tags } from "lucide-react";
import { FungsiFormDrawer } from "./fungsi-form-drawer";
import { FungsiDeleteButton } from "./fungsi-row-actions";

export default async function FungsiTimPage() {
  await requirePageRole([AppRole.SUPER_ADMIN, AppRole.ADMIN]);

  const rows = await prisma.fungsiTim.findMany({
    where: { deletedAt: null },
    orderBy: [{ sortOrder: "asc" }, { kode: "asc" }],
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Fungsi Tim"
        description={`${rows.length} fungsi terdaftar`}
        action={<FungsiFormDrawer />}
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
              title="Belum ada fungsi tim"
              description="Tambah fungsi pertama (mis. SOSIAL, PRODUKSI)."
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
                  <FungsiFormDrawer
                    row={{
                      id: f.id,
                      kode: f.kode,
                      nama: f.nama,
                      deskripsi: f.deskripsi,
                      sortOrder: f.sortOrder,
                    }}
                  />
                  <FungsiDeleteButton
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
