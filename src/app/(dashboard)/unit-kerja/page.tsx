import { prisma } from "@/infrastructure/database/prisma/client";
import { requirePageRole } from "@/shared/lib/authz";
import { AppRole, StatusPegawai } from "@/generated/prisma/client";
import {
  Card,
  StatusBadge,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@bpsprovkaltara/design-system";
import { PageHeader } from "@bpsprovkaltara/design-system";
import { TableEmpty } from "@bpsprovkaltara/design-system";
import { Building2 } from "lucide-react";
import { KepalaEditDrawer } from "./kepala-edit-drawer";

export default async function UnitKerjaPage() {
  await requirePageRole([AppRole.SUPER_ADMIN, AppRole.ADMIN]);

  const [units, pegawaiOptions] = await Promise.all([
    prisma.unitKerja.findMany({
      where: { deletedAt: null },
      include: { kepala: { select: { id: true, namaLengkap: true } } },
      orderBy: [{ level: "asc" }, { sortOrder: "asc" }, { name: "asc" }],
    }),
    prisma.pegawai.findMany({
      where: { deletedAt: null, status: StatusPegawai.AKTIF },
      select: { id: true, namaLengkap: true },
      orderBy: { namaLengkap: "asc" },
    }),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        titleClassName="font-display"
        title="Unit Kerja"
        description={`${units.length} unit kerja — tetapkan kepala satker untuk membuka fitur KEPALA`}
      />

      <Card className="overflow-x-auto rounded-2xl border-border-subtle p-0 shadow-elevation-1">
        <Table className="table-polished">
          <TableHeader>
            <TableRow>
              <TableHead>Nama</TableHead>
              <TableHead>Kode</TableHead>
              <TableHead>Level</TableHead>
              <TableHead>Kepala Satker</TableHead>
              <TableHead className="text-right">Aksi</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {units.length === 0 && (
              <TableEmpty
                colSpan={5}
                icon={Building2}
                title="Belum ada unit kerja"
                description="Data unit kerja kosong."
              />
            )}
            {units.map((u) => (
              // Target anchor untuk hasil global search (/unit-kerja#unit-<id>);
              // halaman ini menampilkan seluruh pohon tanpa filter.
              <TableRow key={u.id} id={`unit-${u.id}`} className="scroll-mt-24">
                <TableCell>
                  <span
                    style={{ paddingLeft: `${(u.level - 1) * 1.25}rem` }}
                    className="font-medium text-content-primary"
                  >
                    {u.name}
                  </span>
                </TableCell>
                <TableCell className="text-muted-foreground">{u.code}</TableCell>
                <TableCell className="text-muted-foreground">{u.level}</TableCell>
                <TableCell>
                  {u.kepala ? (
                    <span className="text-content-primary">
                      {u.kepala.namaLengkap}
                    </span>
                  ) : (
                    <StatusBadge variant="outline">Belum ditetapkan</StatusBadge>
                  )}
                </TableCell>
                <TableCell className="text-right">
                  <KepalaEditDrawer
                    unitKerjaId={u.id}
                    unitKerjaName={u.name}
                    currentKepalaId={u.kepalaId}
                    pegawaiOptions={pegawaiOptions}
                  />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}
