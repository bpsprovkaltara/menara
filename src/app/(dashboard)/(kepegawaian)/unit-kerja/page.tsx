import Link from "next/link";
import { prisma } from "@/infrastructure/database/prisma/client";
import { requirePageRole } from "@/shared/lib/authz";
import { resolveListUnitKerjaUseCase } from "@/application/composition/unit-kerja";
import { unwrap } from "@/interface-adapters/http/unwrap";
import { AppRole, StatusPegawai } from "@/generated/prisma/client";
import {
  PageHeader,
  StatusBadge,
  Table,
  TableBody,
  TableCell,
  TableEmpty,
  TableHead,
  TableHeader,
  TableRow,
} from "@bpsprovkaltara/design-system";
import { AlertTriangle, Building2 } from "lucide-react";
import { DataTableCard } from "@/components/ui/data-table-card";
import { RowDetailLink } from "@/components/ui/row-detail-link";
import { JENIS_SATKER_LABELS } from "@/shared/constants";
import { ringkasKepemimpinanUnit } from "@/shared/lib/kepemimpinan-unit";

/**
 * Daftar unit kerja sebagai pintu masuk profil per unit.
 *
 * Penetapan kepala satker TIDAK ada di sini — kolomnya hanya menampilkan
 * keadaan. Penetapan dilakukan dari Peta Jabatan, tempat terlihat jabatan apa
 * yang sedang diisi siapa, dan divalidasi terhadap penugasan yang nyata.
 *
 * Tanpa paginasi dan pencarian: unit kerja berjumlah segelintir (satu baris
 * per satker) sehingga kontrol itu hanya akan menambah beban tanpa menolong.
 */
export default async function UnitKerjaPage() {
  await requirePageRole([AppRole.SUPER_ADMIN, AppRole.ADMIN]);

  const useCase = resolveListUnitKerjaUseCase();
  const { data: units } = unwrap(
    await useCase.execute({ page: 1, limit: 100 })
  );

  const [jumlahPegawai, kepemimpinan] = await Promise.all([
    prisma.pegawai.groupBy({
      by: ["unitKerjaId"],
      where: { deletedAt: null, status: StatusPegawai.AKTIF },
      _count: { _all: true },
    }),
    ringkasKepemimpinanUnit(
      prisma,
      units.map((unit) => ({
        id: unit.id,
        kepalaId: unit.kepalaId,
        formasiKepalaId: unit.formasiKepalaId,
      }))
    ),
  ]);

  const pegawaiPerUnit = new Map(
    jumlahPegawai.map((row) => [row.unitKerjaId, row._count._all])
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Unit Kerja"
        description={`${units.length} unit kerja. Buka detail untuk melihat profil, komposisi pegawai, dan ringkasan ABK satu unit.`}
      />

      <DataTableCard>
        <Table className="table-polished">
          <TableHeader>
            <TableRow>
              <TableHead>Nama</TableHead>
              <TableHead>Kode BPS</TableHead>
              <TableHead>Jenis Satker</TableHead>
              <TableHead>Kepala Satker</TableHead>
              <TableHead className="text-center">Pegawai Aktif</TableHead>
              <TableHead className="text-right">Aksi</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {units.length === 0 && (
              <TableEmpty
                colSpan={6}
                icon={Building2}
                title="Belum ada unit kerja"
                description="Data unit kerja kosong."
              />
            )}
            {units.map((unit) => {
              const pimpinan = kepemimpinan.get(unit.id);
              return (
                // Target anchor untuk hasil global search (/unit-kerja#unit-<id>).
                <TableRow
                  key={unit.id}
                  id={`unit-${unit.id}`}
                  className="scroll-mt-24"
                >
                  <TableCell>
                    <Link
                      href={`/unit-kerja/${unit.id}`}
                      className="font-medium text-content-primary hover:text-primary hover:underline"
                    >
                      {unit.name}
                    </Link>
                  </TableCell>
                  <TableCell className="font-mono text-xs text-muted-foreground">
                    {unit.kodeBps ?? unit.code}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {unit.jenisSatker
                      ? JENIS_SATKER_LABELS[unit.jenisSatker]
                      : "—"}
                  </TableCell>
                  <TableCell>
                    {pimpinan?.namaKepala ? (
                      <span className="inline-flex items-center gap-1.5">
                        <span className="text-content-primary">
                          {pimpinan.namaKepala}
                        </span>
                        {pimpinan.drift && (
                          <span
                            title="Kepala tercatat bukan pengisi jabatan kepala saat ini"
                            className="inline-flex items-center text-warning"
                          >
                            <AlertTriangle className="h-3.5 w-3.5" aria-hidden />
                            <span className="sr-only">
                              Kepala tercatat bukan pengisi jabatan kepala saat
                              ini
                            </span>
                          </span>
                        )}
                      </span>
                    ) : (
                      <StatusBadge variant="outline">
                        Belum ditetapkan
                      </StatusBadge>
                    )}
                  </TableCell>
                  <TableCell className="text-center tabular-nums">
                    {pegawaiPerUnit.get(unit.id) ?? 0}
                  </TableCell>
                  <TableCell className="text-right">
                    <RowDetailLink
                      href={`/unit-kerja/${unit.id}`}
                      label={`Lihat detail ${unit.name}`}
                    />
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
