import Link from "next/link";
import { prisma } from "@/infrastructure/database/prisma/client";
import { Prisma } from "@/generated/prisma/client";
import { PakPegawaiFilterBar } from "./filter-bar";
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

export default async function PakPegawaiListPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  await requirePageRole([AdminRole.SUPER_ADMIN, AdminRole.HR_ADMIN, AdminRole.HR_VIEWER]);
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

  const [rows, total, satker] = await Promise.all([
    prisma.pegawai.findMany({
      where,
      include: {
        jenjangJabatan: { select: { nama: true } },
        golonganRef: { select: { kode: true } },
        penetapanPak: {
          orderBy: { tanggalPak: "desc" },
          take: 1,
          select: { nilaiPakLama: true, nilaiAkIntegrasi: true, tanggalPak: true },
        },
        skpTahunan: {
          where: { tahun },
          select: { predikatSkp: { select: { nama: true } } },
          take: 1,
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
    return `/pak/pegawai?${params.toString()}`;
  };

  return (
    <div>
      <div className="mb-2">
        <Link
          href="/pak"
          className="text-sm text-muted-foreground hover:text-foreground"
        >
          ← Proyeksi PAK
        </Link>
      </div>
      <PageHeader
        title="Data PAK per Pegawai"
        description={`${total} pegawai · nilai PAK terakhir & predikat SKP ${tahun}.`}
        className="mb-6"
      />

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
              <TableHead>Predikat SKP {tahun}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 && (
              <TableRow>
                <TableCell
                  colSpan={5}
                  className="py-10 text-center text-muted-foreground"
                >
                  Tidak ada pegawai yang cocok.
                </TableCell>
              </TableRow>
            )}
            {rows.map((p) => {
              const pak = p.penetapanPak[0];
              const skp = p.skpTahunan[0];
              const nilai = pak ? pak.nilaiPakLama + pak.nilaiAkIntegrasi : null;
              return (
                <TableRow key={p.id}>
                  <TableCell>
                    <Link
                      href={`/pak/pegawai/${p.id}`}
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
                    {skp ? (
                      <StatusBadge variant="secondary">
                        {skp.predikatSkp.nama}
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
