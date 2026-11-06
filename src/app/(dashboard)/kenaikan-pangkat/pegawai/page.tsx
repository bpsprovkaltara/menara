import Link from "next/link";
import { PakPegawaiFilterBar } from "./filter-bar";
import { requirePageRole } from "@/shared/lib/authz";
import { HR_READ_ROLES } from "@/shared/lib/roles";
import { unwrap } from "@/interface-adapters/http/unwrap";
import { resolveGetPakPegawaiPageDataUseCase } from "@/application/composition/pak";
import { resolveOpsiSatkerUseCase } from "@/application/composition/pegawai";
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
import { AppTablePagination } from "@/presentation/lib/ds-link";

const PAGE_SIZE = 20;

function pickStr(value: string | string[] | undefined): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

export default async function PakPegawaiListPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  await requirePageRole(HR_READ_ROLES);
  const sp = await searchParams;
  const search = pickStr(sp.search);
  const satkerId = pickStr(sp.satkerId);
  const page = Math.max(1, Number(pickStr(sp.page) ?? "1") || 1);
  const tahun = new Date().getFullYear();

  const [dataResult, satkerResult] = await Promise.all([
    resolveGetPakPegawaiPageDataUseCase().execute({
      ...(search && { search }),
      ...(satkerId && { unitKerjaId: satkerId }),
      tahun,
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
    resolveOpsiSatkerUseCase().execute(),
  ]);
  const data = unwrap(dataResult);
  const rows = data.rows;
  const total = data.total;
  const satker = unwrap(satkerResult).satker;
  const totalPegawaiAktif = data.ringkasan.totalPegawai;
  const totalPunyaPak = data.ringkasan.totalPunyaPak;
  const totalAkTahunIni = data.ringkasan.totalAkTahun;

  const pageHref = (target: number) => {
    const params = new URLSearchParams();
    if (search) params.set("search", search);
    if (satkerId) params.set("satkerId", satkerId);
    params.set("page", String(target));
    return `/kenaikan-pangkat/pegawai?${params.toString()}`;
  };

  const summary = [
    { label: "Total pegawai", value: totalPegawaiAktif },
    { label: "Punya penetapan PAK", value: totalPunyaPak },
    { label: `AK bulanan terisi ${tahun}`, value: totalAkTahunIni },
  ];

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <PageHeader
          title="Data PAK per Pegawai"
          description={`${total} pegawai · nilai PAK terakhir & capaian AK bulanan ${tahun}.`}
        />

        <PakPegawaiFilterBar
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
              const pak = p.pakTerakhir;
              const jumlahAk = p.jumlahAkBulananTahun;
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
                    {p.jenjangNama ?? "-"}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {p.golonganKode ?? p.golonganTeks ?? "-"}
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
      </DataTableCard>
    </div>
  );
}
