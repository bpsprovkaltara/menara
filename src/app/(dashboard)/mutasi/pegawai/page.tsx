import Link from "next/link";
import { MutasiPegawaiFilterBar } from "./filter-bar";
import { requirePageRole } from "@/shared/lib/authz";
import { HR_READ_ROLES } from "@/shared/lib/roles";
import {
  resolveGetProfilPegawaiPageDataUseCase,
} from "@/application/composition/mutasi";
import { resolveOpsiSatkerUseCase } from "@/application/composition/pegawai";
import { unwrap } from "@/interface-adapters/http/unwrap";
import { StatusBadge } from "@/presentation/components/ui/status-badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/presentation/components/ui/table";
import { PageHeader } from "@/presentation/components/ui/page-header";
import {
  DataTableCard,
} from "@/presentation/components/patterns/data-table-card";

import { TableEmpty } from "@/presentation/components/ui/table-empty";
import { SearchX } from "lucide-react";
import { RowDetail, AppTablePagination } from "@/presentation/lib/ds-link";

const PAGE_SIZE = 20;

function pickStr(value: string | string[] | undefined): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

export default async function MutasiPegawaiListPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  await requirePageRole(HR_READ_ROLES);
  const sp = await searchParams;
  const search = pickStr(sp.search);
  const satkerId = pickStr(sp.satkerId);
  const page = Math.max(1, Number(pickStr(sp.page) ?? "1") || 1);

  const [pageData, opsiSatker] = await Promise.all([
    resolveGetProfilPegawaiPageDataUseCase()
      .execute({
        ...(search && { search }),
        ...(satkerId && { satkerId }),
        page,
        pageSize: PAGE_SIZE,
      })
      .then(unwrap),
    resolveOpsiSatkerUseCase().execute().then(unwrap),
  ]);
  const { rows, total, totalProfil, totalPegawai } = pageData;
  const satker = opsiSatker.satker;
  const persenTerisi =
    totalPegawai > 0
      ? Math.round((totalProfil / totalPegawai) * 100)
      : 0;
  const totalBelumProfil = Math.max(0, totalPegawai - totalProfil);

  const pageHref = (target: number) => {
    const params = new URLSearchParams();
    if (search) params.set("search", search);
    if (satkerId) params.set("satkerId", satkerId);
    params.set("page", String(target));
    return `/mutasi/pegawai?${params.toString()}`;
  };

  const summary = [
    { label: "Total pegawai", value: totalPegawai },
    {
      label: "Profil terisi",
      value: `${totalProfil} (${persenTerisi}%)`,
    },
    { label: "Belum ada profil", value: totalBelumProfil },
  ];

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <PageHeader
          title="Profil & Penilaian per Pegawai"
          description={`${total} pegawai · isi profil pengembangan dan hitung skor per periode.`}
        />

        <MutasiPegawaiFilterBar
          satkerOptions={satker}
        />
      </div>

      <DataTableCard
        summary={summary}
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
                  {p.unitKerjaNama}
                </TableCell>
                <TableCell className="text-muted-foreground">
                  {p.jenjangNama ?? "-"}
                </TableCell>
                <TableCell>
                  {p.punyaProfil ? (
                    <StatusBadge variant="approved">Sudah diisi</StatusBadge>
                  ) : (
                    <StatusBadge variant="secondary">Belum</StatusBadge>
                  )}
                </TableCell>
                <TableCell className="text-center text-muted-foreground">
                  {p.jumlahPenilaianMutasi}
                </TableCell>
                <TableCell className="text-center text-muted-foreground">
                  {p.jumlahPenilaianTb}
                </TableCell>
                <TableCell className="text-right">
                  <RowDetail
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
