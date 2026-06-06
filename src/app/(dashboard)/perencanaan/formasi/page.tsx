import Link from "next/link";
import { Plus } from "lucide-react";
import { prisma } from "@/infrastructure/database/prisma/client";
import { Prisma, JenisJabatan } from "@/generated/prisma/client";
import { FormasiFilterBar } from "./formasi-filter-bar";
import { JENIS_JABATAN_LABELS } from "@/shared/constants";
import { requirePageRole } from "@/shared/lib/authz";
import { AdminRole } from "@/generated/prisma/client";
import {
  Button,
  Card,
  PageHeader,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@bpsprovkaltara/design-system";
import { LinkButton } from "@/components/ui/link-button";
import { FormasiFormDrawer, type FormasiFormOptions } from "./formasi-form-drawer";
import { FormasiRowActions } from "./formasi-row-actions";

const PAGE_SIZE = 20;

function pickStr(value: string | string[] | undefined): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function pickEnum<T extends Record<string, string>>(
  e: T,
  value: string | undefined
): T[keyof T] | undefined {
  return value && Object.values(e).includes(value)
    ? (value as T[keyof T])
    : undefined;
}

export default async function FormasiListPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  await requirePageRole([
    AdminRole.SUPER_ADMIN,
    AdminRole.HR_ADMIN,
    AdminRole.HR_VIEWER,
  ]);
  const sp = await searchParams;
  const search = pickStr(sp.search);
  const satkerId = pickStr(sp.satkerId);
  const jenisJabatan = pickEnum(JenisJabatan, pickStr(sp.jenisJabatan));
  const page = Math.max(1, Number(pickStr(sp.page) ?? "1") || 1);

  const where: Prisma.FormasiJabatanWhereInput = { deletedAt: null };
  if (search) where.namaJabatan = { contains: search, mode: "insensitive" };
  if (satkerId) where.satkerId = satkerId;
  if (jenisJabatan) where.jenisJabatan = jenisJabatan;

  const [rows, total, satker, jenjang] = await Promise.all([
    prisma.formasiJabatan.findMany({
      where,
      include: {
        satker: { select: { name: true, kodeBps: true } },
        jenjangJabatan: { select: { nama: true } },
        _count: { select: { kebutuhan: true, penugasan: true } },
      },
      orderBy: [{ satker: { kodeBps: "asc" } }, { namaJabatan: "asc" }],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
    prisma.formasiJabatan.count({ where }),
    prisma.unitKerja.findMany({
      where: { deletedAt: null, kodeBps: { not: null } },
      select: { id: true, name: true },
      orderBy: { kodeBps: "asc" },
    }),
    prisma.jenjangJabatan.findMany({
      select: { id: true, nama: true },
      orderBy: [{ kategori: "asc" }, { koefisienTahunan: "asc" }],
    }),
  ]);

  const satkerOptions = satker.map((s) => ({ id: s.id, nama: s.name }));
  const jenjangOptions = jenjang.map((j) => ({ id: j.id, nama: j.nama }));

  const formOptions: FormasiFormOptions = {
    satker: satkerOptions,
    jenjang: jenjangOptions,
  };

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const pageHref = (target: number) => {
    const params = new URLSearchParams();
    if (search) params.set("search", search);
    if (satkerId) params.set("satkerId", satkerId);
    if (jenisJabatan) params.set("jenisJabatan", jenisJabatan);
    params.set("page", String(target));
    return `/perencanaan/formasi?${params.toString()}`;
  };

  return (
    <div>
      <div className="mb-2">
        <Link
          href="/perencanaan"
          className="text-sm text-muted-foreground hover:text-foreground"
        >
          ← Perencanaan
        </Link>
      </div>
      <PageHeader
        title="Formasi Jabatan"
        description={`${total} jabatan terdaftar untuk perencanaan ABK.`}
        className="mb-6"
        action={
          <FormasiFormDrawer
            mode="create"
            options={formOptions}
            trigger={
              <Button iconLeft={<Plus className="h-4 w-4" />}>
                Tambah Formasi
              </Button>
            }
          />
        }
      />

      <FormasiFilterBar satkerOptions={satkerOptions} />

      <Card className="overflow-x-auto rounded-2xl border-border-subtle p-0 shadow-elevation-1">
        <Table className="table-polished">
          <TableHeader>
            <TableRow>
              <TableHead>Nama Jabatan</TableHead>
              <TableHead>Satuan Kerja</TableHead>
              <TableHead>Jenis</TableHead>
              <TableHead>Jenjang</TableHead>
              <TableHead className="text-center">Kebutuhan</TableHead>
              <TableHead className="text-center">Penugasan</TableHead>
              <TableHead className="text-right">Aksi</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 && (
              <TableRow>
                <TableCell
                  colSpan={7}
                  className="py-10 text-center text-muted-foreground"
                >
                  Belum ada formasi jabatan.
                </TableCell>
              </TableRow>
            )}
            {rows.map((f) => (
              <TableRow key={f.id}>
                <TableCell>
                  <Link
                    href={`/perencanaan/formasi/${f.id}`}
                    className="font-medium text-primary hover:underline"
                  >
                    {f.namaJabatan}
                  </Link>
                </TableCell>
                <TableCell className="text-muted-foreground">
                  {f.satker.name}
                  {f.satker.kodeBps && (
                    <div className="text-xs text-muted-foreground">
                      {f.satker.kodeBps}
                    </div>
                  )}
                </TableCell>
                <TableCell className="text-muted-foreground">
                  {JENIS_JABATAN_LABELS[f.jenisJabatan]}
                </TableCell>
                <TableCell className="text-muted-foreground">
                  {f.jenjangJabatan?.nama ?? "-"}
                </TableCell>
                <TableCell className="text-center text-muted-foreground">
                  {f._count.kebutuhan}
                </TableCell>
                <TableCell className="text-center text-muted-foreground">
                  {f._count.penugasan}
                </TableCell>
                <TableCell className="text-right">
                  <FormasiRowActions
                    formasiId={f.id}
                    namaJabatan={f.namaJabatan}
                    options={formOptions}
                  />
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
