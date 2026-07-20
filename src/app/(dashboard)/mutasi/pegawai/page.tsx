import Link from "next/link";
import { prisma } from "@/infrastructure/database/prisma/client";
import { Prisma } from "@/generated/prisma/client";
import { MutasiPegawaiFilterBar } from "./filter-bar";
import { requirePageRole } from "@/shared/lib/authz";
import { AppRole } from "@/generated/prisma/client";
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
import { BackLink } from "@/components/ui/back-link";
import { StatCard } from "@/components/ui/stat-card";
import { TablePagination } from "@bpsprovkaltara/design-system";
import { TableEmpty } from "@bpsprovkaltara/design-system";
import { SearchX, Users, ClipboardCheck, ClipboardX } from "lucide-react";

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

  return (
    <div>
      <div className="mb-4">
        <BackLink href="/mutasi" label="Mutasi & Tugas Belajar" />
      </div>
      <PageHeader
          titleClassName="font-display"
        title="Profil & Penilaian per Pegawai"
        description={`${total} pegawai · isi profil pengembangan dan hitung skor per periode.`}
        className="mb-6"
      />

      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-3">
        <StatCard
          title="Total Pegawai"
          value={String(totalPegawaiAktif)}
          icon={<Users />}
          accent="brand"
        />
        <StatCard
          title="Profil Terisi"
          value={String(totalProfilTerisi)}
          helper={`${persenTerisi}% dari total pegawai`}
          icon={<ClipboardCheck />}
          accent="success"
        />
        <StatCard
          title="Belum Ada Profil"
          value={String(totalBelumProfil)}
          helper="Prasyarat skoring mutasi & TBIB"
          icon={<ClipboardX />}
          accent="warning"
        />
      </div>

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
              <TableEmpty
                colSpan={6}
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
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>

      <TablePagination
            hideWhenSinglePage
        page={page}
        total={total}
        pageSize={PAGE_SIZE}
        hrefForPage={pageHref}
      />
    </div>
  );
}
