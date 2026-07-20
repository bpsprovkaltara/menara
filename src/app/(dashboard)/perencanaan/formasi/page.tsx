import Link from "next/link";
import { Plus, Briefcase, GraduationCap, HardHat, Building2 } from "lucide-react";
import { prisma } from "@/infrastructure/database/prisma/client";
import { Prisma, JenisJabatan } from "@/generated/prisma/client";
import { FormasiFilterBar } from "./formasi-filter-bar";
import { JENIS_JABATAN_LABELS } from "@/shared/constants";
import { requirePageRole } from "@/shared/lib/authz";
import { AppRole } from "@/generated/prisma/client";
import {
  Button,
  Card,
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
    AppRole.SUPER_ADMIN,
    AppRole.ADMIN,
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

  const [rows, total, satker, jenjang, jenisCount] = await Promise.all([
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
    prisma.formasiJabatan.groupBy({
      by: ["jenisJabatan"],
      where: { deletedAt: null },
      _count: true,
    }),
  ]);

  const countFor = (jenis: JenisJabatan) =>
    jenisCount.find((j) => j.jenisJabatan === jenis)?._count ?? 0;
  const totalFormasiAktif = jenisCount.reduce((sum, j) => sum + j._count, 0);
  const totalFungsional = countFor(JenisJabatan.FUNGSIONAL);
  const totalPelaksana = countFor(JenisJabatan.PELAKSANA);
  const totalStruktural =
    countFor(JenisJabatan.JPT) +
    countFor(JenisJabatan.ADMINISTRATOR) +
    countFor(JenisJabatan.PENGAWAS);

  const satkerOptions = satker.map((s) => ({ id: s.id, nama: s.name }));
  const jenjangOptions = jenjang.map((j) => ({ id: j.id, nama: j.nama }));

  const formOptions: FormasiFormOptions = {
    satker: satkerOptions,
    jenjang: jenjangOptions,
  };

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
      <div className="mb-4">
        <BackLink href="/perencanaan" label="Perencanaan" />
      </div>
      <PageHeader
          titleClassName="font-display"
        title="Formasi Jabatan"
        description={`${total} jabatan terdaftar untuk perencanaan ABK.`}
        className="mb-6"
        action={
          <FormasiFormDrawer
            options={formOptions}
            trigger={
              <Button size="sm" iconLeft={<Plus className="h-4 w-4" />}>
                Tambah Formasi
              </Button>
            }
          />
        }
      />

      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard
          title="Total Formasi"
          value={String(totalFormasiAktif)}
          icon={<Briefcase />}
          accent="brand"
        />
        <StatCard
          title="Fungsional"
          value={String(totalFungsional)}
          icon={<GraduationCap />}
          accent="info"
        />
        <StatCard
          title="Pelaksana"
          value={String(totalPelaksana)}
          icon={<HardHat />}
          accent="success"
        />
        <StatCard
          title="Struktural"
          value={String(totalStruktural)}
          icon={<Building2 />}
          accent="warning"
        />
      </div>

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
              <TableEmpty
                colSpan={7}
                title="Belum ada formasi jabatan"
                description="Tambah formasi melalui tombol di atas, atau reset filter."
              />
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
                    defaults={{
                      satkerId: f.satkerId,
                      namaJabatan: f.namaJabatan,
                      jenisJabatan: f.jenisJabatan,
                      jenjangJabatanId: f.jenjangJabatanId,
                    }}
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
