import { redirect } from "next/navigation";
import {
  DataTableCard,
} from "@/presentation/components/patterns/data-table-card";
import { FilterChips } from "@/presentation/components/patterns/filter-chips";
import { PageHeader } from "@/presentation/components/ui/page-header";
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
import { requirePageRole } from "@/shared/lib/authz";
import { AppRole } from "@/shared/lib/roles";
import { unwrap } from "@/interface-adapters/http/unwrap";
import {
  resolveKapasitasLayananUseCase,
  resolveListAntreanTiketUseCase,
} from "@/application/composition/layanan";
import { UKURAN_HALAMAN } from "@/core/use-cases/layanan/ListTiketSaya";
import { AppTablePagination, RowDetail, renderNavLink } from "@/presentation/lib/ds-link";
import { buildPageHref, parsePageParam } from "@/shared/utils/pagination";
import { labelSingkatSatker } from "@/shared/utils/satker";
import {
  fmtWaktuWita,
  kodePendek,
  labelJenisTiket,
  labelMenunggu,
  statusTiketLabel,
  statusTiketVariant,
  TEKS_BANTUAN_ADMIN_PROVINSI,
} from "@/shared/constants/layanan";

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

export default async function AntreanLayananPage({ searchParams }: { searchParams: SearchParams }) {
  const session = await requirePageRole(Object.values(AppRole));
  const userId = session.user.id;
  const kapasitas = unwrap(await resolveKapasitasLayananUseCase().execute({ userId }));
  if (!kapasitas.bolehAntrean) redirect("/layanan");

  const sp = await searchParams;
  const kelompok = sp.kelompok === "ditutup" ? "DITUTUP" : "TERBUKA";
  const page = parsePageParam(sp.page);
  const { rows, total } = unwrap(
    await resolveListAntreanTiketUseCase().execute({ userId, kelompok, page }),
  );
  const kelompokParam = kelompok === "DITUTUP" ? "ditutup" : undefined;

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <PageHeader
          title="Antrean Layanan"
          description="Tiket pegawai yang menunggu tanggapan petugas, diurutkan dari yang paling lama menunggu."
        />
        {kapasitas.adminProvinsi && (
          <p className="text-sm text-muted-foreground">{TEKS_BANTUAN_ADMIN_PROVINSI}</p>
        )}
        <FilterChips
          renderLink={renderNavLink}
          label="Kelompok tiket"
          items={[
            { href: "/layanan/antrean", label: "Terbuka", active: kelompok === "TERBUKA" },
            { href: "/layanan/antrean?kelompok=ditutup", label: "Ditutup", active: kelompok === "DITUTUP" },
          ]}
        />
      </div>

      <DataTableCard
        footer={
          <AppTablePagination
            hideWhenSinglePage
            page={page}
            total={total}
            pageSize={UKURAN_HALAMAN}
            hrefForPage={(target) =>
              buildPageHref("/layanan/antrean", { kelompok: kelompokParam, page: String(page) }, "page", target)
            }
          />
        }
      >
        <Table className="table-polished">
          <TableHeader>
            <TableRow>
              <TableHead>Kode</TableHead>
              <TableHead>Pemilik</TableHead>
              <TableHead>Judul</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="hidden md:table-cell">Menunggu sejak</TableHead>
              <TableHead>Peran Anda</TableHead>
              <TableHead className="text-right">
                <span className="sr-only">Aksi</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 && (
              <TableEmpty
                colSpan={7}
                title={kelompok === "TERBUKA" ? "Antrean kosong" : "Belum ada tiket ditutup"}
                description={kelompok === "TERBUKA" ? "Tidak ada tiket yang menunggu tanggapan." : undefined}
              />
            )}
            {rows.map((t) => (
              <TableRow key={t.id}>
                <TableCell className="font-mono text-xs">{kodePendek(t.id)}</TableCell>
                <TableCell>
                  <div className="font-medium">{t.pemilikNama}</div>
                  <div className="text-xs text-muted-foreground">{labelSingkatSatker(t.satkerNama)}</div>
                </TableCell>
                <TableCell>
                  <div>{t.judul}</div>
                  <div className="text-xs text-muted-foreground">{labelJenisTiket(t)}</div>
                </TableCell>
                <TableCell>
                  <div className="flex flex-col items-start gap-1">
                    <StatusBadge variant={statusTiketVariant(t.status)}>
                      {statusTiketLabel(t.status)}
                    </StatusBadge>
                    <span className="text-xs text-muted-foreground">{labelMenunggu(t, t.peranSaya)}</span>
                  </div>
                </TableCell>
                <TableCell className="hidden text-xs text-muted-foreground md:table-cell">
                  {t.menungguPetugasSejak ? fmtWaktuWita(t.menungguPetugasSejak) : "—"}
                </TableCell>
                <TableCell>
                  <StatusBadge variant={t.peranSaya === "PENJAWAB" ? "secondary" : "outline"}>
                    {t.peranSaya === "PENJAWAB" ? "Menjawab" : "Membaca"}
                  </StatusBadge>
                </TableCell>
                <TableCell className="text-right">
                  <RowDetail href={`/layanan/${t.id}?dari=antrean`} label={`Buka tiket ${kodePendek(t.id)}`} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </DataTableCard>
    </div>
  );
}
