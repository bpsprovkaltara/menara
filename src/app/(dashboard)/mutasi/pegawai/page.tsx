import Link from "next/link";
import { prisma } from "@/infrastructure/database/prisma/client";
import { Prisma } from "@/generated/prisma/client";
import { MutasiPegawaiFilterBar } from "./filter-bar";
import { requirePageRole } from "@/shared/lib/authz";
import { AppRole } from "@/generated/prisma/client";
import {
  StatusBadge,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@bpsprovkaltara/design-system";
import { PageHeader } from "@bpsprovkaltara/design-system";
import { DataTableCard } from "@/components/ui/data-table-card";
import { TablePagination } from "@bpsprovkaltara/design-system";
import { TableEmpty } from "@bpsprovkaltara/design-system";
import { SearchX } from "lucide-react";
import { RowDetailLink } from "@/components/ui/row-detail-link";

const PAGE_SIZE = 20;

function pickStr(value: string | string[] | undefined): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

export default async function MutasiPegawaiListPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  await requirePageRole([AppRole.SUPER_ADMIN, AppRole.ADMIN]);
  const sp = await searchParams;
  const search = pickStr(sp.search);
  const satkerId = pickStr(sp.satkerId);
  const page = Math.max(1, Number(pickStr(sp.page) ?? "1") || 1);

  const where: Prisma.PegawaiWhereInput = { deletedAt: null };
  if (search) {
    where.OR = [
      { namaLengkap: { contains: search, mode: "insensitive" } },
      { nip: { contains: search, mode: "insensitive" } },
    ];
  }
  if (satkerId) where.unitKerjaId = satkerId;

  const [rows, total, satker, totalProfilTerisi, totalPegawaiAktif] =
    await Promise.all([
      prisma.pegawai.findMany({
        where,
        include: {
          jenjangJabatan: { select: { nama: true } },
          unitKerja: { select: { name: true } },
          profilPengembangan: { select: { id: true } },
          _count: {
            select: { penilaianMutasi: true, penilaianTugasBelajar: true },
          },
        },
        orderBy: { namaLengkap: "asc" },
        skip: (page - 1) * PAGE_SIZE,
        take: PAGE_SIZE,
      }),
      prisma.pegawai.count({ where }),
      prisma.unitKerja.findMany({
        where: { deletedAt: null, kodeBps: { not: null } },
        select: { id: true, name: true },
        orderBy: { kodeBps: "asc" },
      }),
      prisma.profilPengembangan.count(),
      prisma.pegawai.count({ where: { deletedAt: null } }),
    ]);
  const persenTerisi =
    totalPegawaiAktif > 0
      ? Math.round((totalProfilTerisi / totalPegawaiAktif) * 100)
      : 0;
  const totalBelumProfil = Math.max(0, totalPegawaiAktif - totalProfilTerisi);

  const pageHref = (target: number) => {
    const params = new URLSearchParams();
    if (search) params.set("search", search);
    if (satkerId) params.set("satkerId", satkerId);
    params.set("page", String(target));
    return `/mutasi/pegawai?${params.toString()}`;
  };

  const summary = [
    { label: "Total pegawai", value: totalPegawaiAktif },
    {
      label: "Profil terisi",
      value: `${totalProfilTerisi} (${persenTerisi}%)`,
    },
    { label: "Belum ada profil", value: totalBelumProfil },
  ];

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <PageHeader
          titleClassName="font-display"
          title="Profil & Penilaian per Pegawai"
          description={`${total} pegawai · isi profil pengembangan dan hitung skor per periode.`}
        />

        <MutasiPegawaiFilterBar
          satkerOptions={satker.map((s) => ({ id: s.id, nama: s.name }))}
        />
      </div>

      <DataTableCard
        summary={summary}
        footer={
          <TablePagination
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
              <TableHead>Pegawai</TableHead>
              <TableHead>Satker</TableHead>
              <TableHead>Jenjang</TableHead>
              <TableHead>Profil</TableHead>
              <TableHead className="text-center">Mutasi</TableHead>
              <TableHead className="text-center">TBIB</TableHead>
              <TableHead className="text-right">Aksi</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 && (
              <TableEmpty
                colSpan={7}
                icon={SearchX}
                title="Tidak ada pegawai yang cocok"
                description="Coba kata kunci lain atau reset filter."
              />
            )}
            {rows.map((p) => (
              <TableRow key={p.id}>
                <TableCell>
                  <Link
                    href={`/mutasi/pegawai/${p.id}`}
                    className="font-medium text-primary hover:underline"
                  >
                    {p.namaLengkap}
                  </Link>
                  <div className="text-xs text-muted-foreground">{p.nip}</div>
                </TableCell>
                <TableCell className="text-muted-foreground">
                  {p.unitKerja.name}
                </TableCell>
                <TableCell className="text-muted-foreground">
                  {p.jenjangJabatan?.nama ?? "-"}
                </TableCell>
                <TableCell>
                  {p.profilPengembangan ? (
                    <StatusBadge variant="approved">Sudah diisi</StatusBadge>
                  ) : (
                    <StatusBadge variant="secondary">Belum</StatusBadge>
                  )}
                </TableCell>
                <TableCell className="text-center text-muted-foreground">
                  {p._count.penilaianMutasi}
                </TableCell>
                <TableCell className="text-center text-muted-foreground">
                  {p._count.penilaianTugasBelajar}
                </TableCell>
                <TableCell className="text-right">
                  <RowDetailLink
                    href={`/mutasi/pegawai/${p.id}`}
                    label={`Lihat detail ${p.namaLengkap}`}
                  />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </DataTableCard>
    </div>
  );
}
