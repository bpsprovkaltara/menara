import Link from "next/link";
import { prisma } from "@/infrastructure/database/prisma/client";
import { Prisma } from "@/generated/prisma/client";
import { MutasiPegawaiFilterBar } from "./filter-bar";
import { requirePageRole } from "@/shared/lib/authz";
import { AdminRole } from "@/generated/prisma/client";
import {
  Card,
  PageHeader,
  StatusBadge,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@bpsprovkaltara/design-system";
import { LinkButton } from "@/components/ui/link-button";

const PAGE_SIZE = 20;

function pickStr(value: string | string[] | undefined): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

export default async function MutasiPegawaiListPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  await requirePageRole([AdminRole.SUPER_ADMIN, AdminRole.HR_ADMIN, AdminRole.HR_VIEWER]);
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

  const [rows, total, satker] = await Promise.all([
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
  ]);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const pageHref = (target: number) => {
    const params = new URLSearchParams();
    if (search) params.set("search", search);
    if (satkerId) params.set("satkerId", satkerId);
    params.set("page", String(target));
    return `/mutasi/pegawai?${params.toString()}`;
  };

  return (
    <div>
      <div className="mb-2">
        <Link
          href="/mutasi"
          className="text-sm text-muted-foreground hover:text-foreground"
        >
          ← Mutasi & Tugas Belajar
        </Link>
      </div>
      <PageHeader
        title="Profil & Penilaian per Pegawai"
        description={`${total} pegawai · isi profil pengembangan dan hitung skor per periode.`}
        className="mb-6"
      />

      <MutasiPegawaiFilterBar
        satkerOptions={satker.map((s) => ({ id: s.id, nama: s.name }))}
      />

      <Card className="overflow-x-auto rounded-2xl border-border-subtle p-0 shadow-elevation-1">
        <Table className="table-polished">
          <TableHeader>
            <TableRow>
              <TableHead>Pegawai</TableHead>
              <TableHead>Satker</TableHead>
              <TableHead>Jenjang</TableHead>
              <TableHead>Profil</TableHead>
              <TableHead className="text-center">Mutasi</TableHead>
              <TableHead className="text-center">TBIB</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 && (
              <TableRow>
                <TableCell
                  colSpan={6}
                  className="py-10 text-center text-muted-foreground"
                >
                  Tidak ada pegawai yang cocok.
                </TableCell>
              </TableRow>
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
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>

      {totalPages > 1 && (
        <div className="mt-4 flex items-center justify-between text-sm">
          <span className="text-muted-foreground">
            Halaman {page} dari {totalPages}
          </span>
          <div className="flex gap-2">
            {page > 1 && (
              <LinkButton variant="outline" href={pageHref(page - 1)}>Sebelumnya</LinkButton>
            )}
            {page < totalPages && (
              <LinkButton variant="outline" href={pageHref(page + 1)}>Berikutnya</LinkButton>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
