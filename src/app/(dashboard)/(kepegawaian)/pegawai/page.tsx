import Link from "next/link";
import { requirePageRole } from "@/shared/lib/authz";
import { HR_READ_ROLES } from "@/shared/lib/roles";
import { unwrap } from "@/interface-adapters/http/unwrap";
import {
  resolveListPegawaiUseCase,
  resolveOpsiFormPegawaiUseCase,
} from "@/application/composition/pegawai";
import { resolveListUnitKerjaUseCase } from "@/application/composition/unit-kerja";
import {
  AppRole,
  JenisJabatan,
  StatusKepegawaian,
} from "@/generated/prisma/enums";
import { PegawaiFilterBar } from "./filter-bar";
import { STATUS_LABELS } from "@/shared/constants";
import { StatusBadge } from "@/presentation/components/ui/status-badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/presentation/components/ui/table";

import { TableEmpty } from "@/presentation/components/ui/table-empty";
import { SearchX } from "lucide-react";

import {
  DataTableCard,
} from "@/presentation/components/patterns/data-table-card";
import { PegawaiCreateButton } from "./pegawai-create-button";
import { PegawaiSyncButton } from "./pegawai-sync-button";
import type { PegawaiFormOptions } from "./pegawai-form-shared";
import { PilihPegawai, PilihSemuaHalaman } from "./pegawai-pilih";
import { PegawaiSalinBar } from "./pegawai-salin-bar";
import type { PegawaiTerpilih } from "@/presentation/lib/salin-pegawai";
import { RowDetail, AppTablePagination } from "@/presentation/lib/ds-link";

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
  const session = await requirePageRole(HR_READ_ROLES);
  const canWrite =
    session?.user.role === AppRole.SUPER_ADMIN ||
    session?.user.role === AppRole.ADMIN;

  const [listResult, opsiResult, unitListResult] = await Promise.all([
    resolveListPegawaiUseCase().execute({
      search,
      unitKerjaId,
      jenisJabatan,
      statusKepegawaian,
      page,
      limit: PAGE_SIZE,
    }),
    resolveOpsiFormPegawaiUseCase().execute(),
    resolveListUnitKerjaUseCase().execute({}),
  ]);
  const { data: rows, total } = unwrap(listResult);
  const opsi = unwrap(opsiResult);
  const unitNama = new Map(
    unwrap(unitListResult).data.map((u) => [u.id, u.name])
  );
  // Potret baris untuk pilih-dan-salin: hanya kolom yang memang tampil di tabel.
  const potret: PegawaiTerpilih[] = rows.map((p) => ({
    id: p.id,
    nama: p.namaLengkap,
    nip: p.nip,
    username: p.username,
    jabatan: p.jabatan,
    satker: unitNama.get(p.unitKerjaId) ?? "",
    golongan: p.golongan,
  }));

  // Serializable option lists for the create/edit drawer.
  const formOptions: PegawaiFormOptions = {
    unitKerja: opsi.satker.map((s) => ({ id: s.id, nama: s.nama })),
    jenjang: opsi.jenjang,
    golongan: opsi.golongan,
    atasan: opsi.atasan,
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
    <div className="space-y-4">
      {/* Tab "Pegawai" yang aktif sudah menamai halaman; judul visual dihapus
          agar tabel naik, tetapi h1 tetap ada untuk pembaca layar. */}
      <h1 className="sr-only">Pegawai</h1>
      <PegawaiFilterBar
        satkerOptions={opsi.satker.map((s) => ({ id: s.id, nama: s.nama }))}
        summary={`${total} pegawai terdaftar`}
        actions={
          canWrite && formOptions ? (
            <>
              <PegawaiSyncButton
                canFullSnapshot={session.user.role === AppRole.SUPER_ADMIN}
              />
              <PegawaiCreateButton options={formOptions} />
            </>
          ) : null
        }
      />
      <DataTableCard
        footer={
          <AppTablePagination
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
              <TableHead className="w-10">
                <PilihSemuaHalaman rows={potret} />
              </TableHead>
              <TableHead>Nama</TableHead>
              <TableHead>Username</TableHead>
              <TableHead>Jabatan &amp; satker</TableHead>
              <TableHead>Gol.</TableHead>
              <TableHead>Status</TableHead>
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
            {rows.map((p, i) => (
              <TableRow key={p.id}>
                <TableCell>
                  <PilihPegawai pegawai={potret[i]} />
                </TableCell>
                <TableCell>
                  <Link
                    href={`/pegawai/${p.id}`}
                    className="font-medium text-primary hover:underline"
                  >
                    {p.namaLengkap}
                  </Link>
                  <div className="text-xs text-muted-foreground">{p.nip}</div>
                </TableCell>
                <TableCell className="font-mono text-xs">
                  {p.username ?? (
                    <span className="text-muted-foreground">—</span>
                  )}
                </TableCell>
                <TableCell>
                  <div>{p.jabatan}</div>
                  <div className="text-xs text-muted-foreground">
                    {unitNama.get(p.unitKerjaId) ?? "—"}
                  </div>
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
                  <RowDetail
                    href={`/pegawai/${p.id}`}
                    label={`Lihat detail ${p.namaLengkap}`}
                  />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </DataTableCard>
      <PegawaiSalinBar />
    </div>
  );
}
