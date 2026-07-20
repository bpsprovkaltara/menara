import Link from "next/link";
import { prisma } from "@/infrastructure/database/prisma/client";
import { requirePageRole } from "@/shared/lib/authz";
import {
  AppRole,
  Prisma,
  JenisJabatan,
  StatusPegawai,
  StatusKepegawaian,
} from "@/generated/prisma/client";
import { PegawaiFilterBar } from "./filter-bar";
import { STATUS_LABELS } from "@/shared/constants";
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
import { TablePagination } from "@bpsprovkaltara/design-system";
import { TableEmpty } from "@bpsprovkaltara/design-system";
import { Activity, SearchX } from "lucide-react";
import { PegawaiRowActions } from "./pegawai-row-actions";
import { PegawaiCreateButton } from "./pegawai-create-button";
import { PegawaiSyncButton } from "./pegawai-sync-button";
import type { PegawaiFormOptions } from "./pegawai-form-shared";
import { LinkButton } from "@bpsprovkaltara/design-system";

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
  const session = await requirePageRole([AppRole.SUPER_ADMIN, AppRole.ADMIN]);
  const canWrite =
    session?.user.role === AppRole.SUPER_ADMIN ||
    session?.user.role === AppRole.ADMIN;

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

  const [rows, total, satker, jenjang, golongan, atasan] = await Promise.all([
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
      select: { id: true, kode: true },
      orderBy: { batasAtas: "asc" },
    }),
    prisma.pegawai.findMany({
      where: { deletedAt: null, status: StatusPegawai.AKTIF },
      select: { id: true, namaLengkap: true },
      orderBy: { namaLengkap: "asc" },
    }),
  ]);

  // Serializable option lists for the create/edit drawer.
  const formOptions: PegawaiFormOptions = {
    unitKerja: satker.map((s) => ({ id: s.id, nama: s.name })),
    jenjang: jenjang.map((j) => ({ id: j.id, nama: j.nama })),
    golongan: golongan.map((g) => ({ id: g.id, kode: g.kode })),
    atasan: atasan.map((a) => ({ id: a.id, nama: a.namaLengkap })),
  };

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
          titleClassName="font-display"
        title="Pegawai"
        description={`${total} pegawai terdaftar`}
        action={
          <div className="flex flex-wrap items-center gap-2">
            {canWrite && formOptions ? (
              <PegawaiSyncButton
                canFullSnapshot={session.user.role === AppRole.SUPER_ADMIN}
              />
            ) : null}
            <LinkButton size="sm"
              href="/pegawai/status-data"
              variant="outline"
              iconLeft={<Activity className="h-4 w-4" />}
            >
              Status Data
            </LinkButton>
            {canWrite && formOptions ? (
              <PegawaiCreateButton options={formOptions} />
            ) : null}
          </div>
        }
        className="mb-6"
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
                  />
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
