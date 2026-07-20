import Link from "next/link";
import { prisma } from "@/infrastructure/database/prisma/client";
import { Prisma } from "@/generated/prisma/client";
import { PakPegawaiFilterBar } from "./filter-bar";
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
import { SearchX, Users, Award, CalendarCheck } from "lucide-react";

const PAGE_SIZE = 20;

function pickStr(value: string | string[] | undefined): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

export default async function PakPegawaiListPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  await requirePageRole([AppRole.SUPER_ADMIN, AppRole.ADMIN]);
  const sp = await searchParams;
  const search = pickStr(sp.search);
  const satkerId = pickStr(sp.satkerId);
  const page = Math.max(1, Number(pickStr(sp.page) ?? "1") || 1);
  const tahun = new Date().getFullYear();

  const where: Prisma.PegawaiWhereInput = { deletedAt: null };
  if (search) {
    where.OR = [
      { namaLengkap: { contains: search, mode: "insensitive" } },
      { nip: { contains: search, mode: "insensitive" } },
    ];
  }
  if (satkerId) where.unitKerjaId = satkerId;

  const [rows, total, satker, totalPegawaiAktif, totalPunyaPak, totalAkTahunIni] =
    await Promise.all([
      prisma.pegawai.findMany({
        where,
        include: {
          jenjangJabatan: { select: { nama: true } },
          golonganRef: { select: { kode: true } },
          penetapanPak: {
            orderBy: { tanggalPak: "desc" },
            take: 1,
            select: { nilaiAkKumulatif: true, tanggalPak: true },
          },
          _count: {
            select: { akBulanan: { where: { tahun } } },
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
      prisma.pegawai.count({ where: { deletedAt: null } }),
      prisma.pegawai.count({
        where: { deletedAt: null, penetapanPak: { some: {} } },
      }),
      prisma.akBulanan.count({ where: { tahun } }),
    ]);

  const pageHref = (target: number) => {
    const params = new URLSearchParams();
    if (search) params.set("search", search);
    if (satkerId) params.set("satkerId", satkerId);
    params.set("page", String(target));
    return `/kenaikan-pangkat/pegawai?${params.toString()}`;
  };

  return (
    <div>
      <div className="mb-4">
        <BackLink href="/kenaikan-pangkat" label="Kenaikan Pangkat" />
      </div>
      <PageHeader
          titleClassName="font-display"
        title="Data PAK per Pegawai"
        description={`${total} pegawai · nilai PAK terakhir & capaian AK bulanan ${tahun}.`}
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
          title="Punya Penetapan PAK"
          value={String(totalPunyaPak)}
          icon={<Award />}
          accent="info"
        />
        <StatCard
          title={`AK Bulanan Terisi ${tahun}`}
          value={String(totalAkTahunIni)}
          icon={<CalendarCheck />}
          accent="success"
        />
      </div>

      <PakPegawaiFilterBar
        satkerOptions={satker.map((s) => ({ id: s.id, nama: s.name }))}
      />

      <Card className="overflow-x-auto rounded-2xl border-border-subtle p-0 shadow-elevation-1">
        <Table className="table-polished">
          <TableHeader>
            <TableRow>
              <TableHead>Pegawai</TableHead>
              <TableHead>Jenjang</TableHead>
              <TableHead>Gol.</TableHead>
              <TableHead className="text-right">PAK Terakhir</TableHead>
              <TableHead>Capaian AK {tahun}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 && (
              <TableEmpty
                colSpan={5}
                icon={SearchX}
                title="Tidak ada pegawai yang cocok"
                description="Coba kata kunci lain atau reset filter."
              />
            )}
            {rows.map((p) => {
              const pak = p.penetapanPak[0];
              const jumlahAk = p._count.akBulanan;
              const nilai = pak?.nilaiAkKumulatif ?? null;
              return (
                <TableRow key={p.id}>
                  <TableCell>
                    <Link
                      href={`/kenaikan-pangkat/pegawai/${p.id}`}
                      className="font-medium text-primary hover:underline"
                    >
                      {p.namaLengkap}
                    </Link>
                    <div className="text-xs text-muted-foreground">{p.nip}</div>
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {p.jenjangJabatan?.nama ?? "-"}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {p.golonganRef?.kode ?? p.golongan ?? "-"}
                  </TableCell>
                  <TableCell className="text-right">
                    {nilai != null ? (
                      nilai.toFixed(2)
                    ) : (
                      <span className="text-xs text-muted-foreground">—</span>
                    )}
                  </TableCell>
                  <TableCell>
                    {jumlahAk > 0 ? (
                      <StatusBadge variant="secondary">
                        {jumlahAk} bulan terisi
                      </StatusBadge>
                    ) : (
                      <span className="text-xs text-muted-foreground">
                        Belum ada
                      </span>
                    )}
                  </TableCell>
                </TableRow>
              );
            })}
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
