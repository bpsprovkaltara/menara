import Link from "next/link";
import { prisma } from "@/infrastructure/database/prisma/client";
import {
  Prisma,
  JenisJabatan,
  StatusKepegawaian,
} from "@/generated/prisma/client";
import { PegawaiFilterBar } from "./filter-bar";
import { STATUS_LABELS } from "@/shared/constants";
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
import { PegawaiCreateButton } from "./pegawai-create-button";
import { PegawaiRowActions } from "./pegawai-row-actions";
import type { PegawaiFormOptions } from "./pegawai-form-drawer";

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

export default async function PegawaiPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const sp = await searchParams;
  const search = pickStr(sp.search);
  const unitKerjaId = pickStr(sp.unitKerjaId);
  const jenisJabatan = pickEnum(JenisJabatan, pickStr(sp.jenisJabatan));
  const statusKepegawaian = pickEnum(
    StatusKepegawaian,
    pickStr(sp.statusKepegawaian)
  );
  const page = Math.max(1, Number(pickStr(sp.page) ?? "1") || 1);

  const where: Prisma.PegawaiWhereInput = { deletedAt: null };
  if (search) {
    where.OR = [
      { namaLengkap: { contains: search, mode: "insensitive" } },
      { nip: { contains: search, mode: "insensitive" } },
      { jabatan: { contains: search, mode: "insensitive" } },
    ];
  }
  if (unitKerjaId) where.unitKerjaId = unitKerjaId;
  if (jenisJabatan) where.jenisJabatan = jenisJabatan;
  if (statusKepegawaian) where.statusKepegawaian = statusKepegawaian;

  const [rows, total, satker, jenjang, golongan] = await Promise.all([
    prisma.pegawai.findMany({
      where,
      include: { unitKerja: { select: { name: true } } },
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
    prisma.jenjangJabatan.findMany({
      select: { id: true, nama: true },
      orderBy: { nama: "asc" },
    }),
    prisma.golongan.findMany({
      select: { kode: true },
      orderBy: { batasAtas: "asc" },
    }),
  ]);

  // Serializable option lists for the create/edit drawer.
  const formOptions: PegawaiFormOptions = {
    unitKerja: satker.map((s) => ({ id: s.id, nama: s.name })),
    jenjang: jenjang.map((j) => ({ id: j.id, nama: j.nama })),
    golongan: golongan.map((g) => ({ kode: g.kode })),
  };

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const pageHref = (target: number) => {
    const params = new URLSearchParams();
    if (search) params.set("search", search);
    if (unitKerjaId) params.set("unitKerjaId", unitKerjaId);
    if (jenisJabatan) params.set("jenisJabatan", jenisJabatan);
    if (statusKepegawaian) params.set("statusKepegawaian", statusKepegawaian);
    params.set("page", String(target));
    return `/pegawai?${params.toString()}`;
  };

  return (
    <div>
      <PageHeader
        title="Pegawai"
        description={`${total} pegawai terdaftar`}
        className="mb-6"
        action={<PegawaiCreateButton options={formOptions} />}
      />

      <PegawaiFilterBar
        satkerOptions={satker.map((s) => ({ id: s.id, nama: s.name }))}
      />

      <Card className="overflow-x-auto rounded-2xl border-border-subtle p-0 shadow-elevation-1">
        <Table className="table-polished">
          <TableHeader>
            <TableRow>
              <TableHead>Nama</TableHead>
              <TableHead>Jabatan</TableHead>
              <TableHead>Satker</TableHead>
              <TableHead>Gol.</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Aksi</TableHead>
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
                    href={`/pegawai/${p.id}`}
                    className="font-medium text-primary hover:underline"
                  >
                    {p.namaLengkap}
                  </Link>
                  <div className="text-xs text-muted-foreground">{p.nip}</div>
                </TableCell>
                <TableCell>{p.jabatan}</TableCell>
                <TableCell className="text-muted-foreground">
                  {p.unitKerja.name}
                </TableCell>
                <TableCell className="text-muted-foreground">
                  {p.golongan}
                </TableCell>
                <TableCell>
                  <StatusBadge variant="secondary">
                    {STATUS_LABELS[p.status]}
                  </StatusBadge>
                </TableCell>
                <TableCell className="text-right">
                  <PegawaiRowActions
                    pegawaiId={p.id}
                    nama={p.namaLengkap}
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
