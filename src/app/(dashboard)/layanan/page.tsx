import { Alert, AlertDescription } from "@/presentation/components/ui/alert";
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
  resolveListTiketSayaUseCase,
} from "@/application/composition/layanan";
import { UKURAN_HALAMAN } from "@/core/use-cases/layanan/ListTiketSaya";
import { AppLinkButton, AppTablePagination, RowDetail, renderNavLink } from "@/presentation/lib/ds-link";
import { buildPageHref, parsePageParam } from "@/shared/utils/pagination";
import {
  ALASAN_GERBANG_LABEL,
  labelJenisTiket,
  TEKS_HUBUNGI_ADMIN,
  TEKS_TANPA_PEGAWAI,
  fmtWaktuWita,
  kodePendek,
  labelMenunggu,
  statusTiketLabel,
  statusTiketVariant,
} from "@/shared/constants/layanan";

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

export default async function LayananPage({ searchParams }: { searchParams: SearchParams }) {
  const session = await requirePageRole(Object.values(AppRole));
  const userId = session.user.id;
  const sp = await searchParams;
  const kelompok = sp.kelompok === "ditutup" ? "DITUTUP" : "TERBUKA";
  const page = parsePageParam(sp.page);

  const [kapasitas, daftar] = await Promise.all([
    resolveKapasitasLayananUseCase().execute({ userId }).then(unwrap),
    resolveListTiketSayaUseCase().execute({ userId, kelompok, page }).then(unwrap),
  ]);
  const { bolehAjukan } = kapasitas;
  const kelompokParam = kelompok === "DITUTUP" ? "ditutup" : undefined;

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <PageHeader
          title="Layanan Kepegawaian"
          description="Ajukan konsultasi kepada petugas kepegawaian dan pantau tanggapannya."
          action={bolehAjukan ? <AppLinkButton href="/layanan/baru">Ajukan</AppLinkButton> : undefined}
        />
        {!kapasitas.punyaPegawai && (
          <Alert variant="warning">
            <AlertDescription>{TEKS_TANPA_PEGAWAI}</AlertDescription>
          </Alert>
        )}
        {kapasitas.alasanTertutup && (
          <Alert variant="warning">
            <AlertDescription>
              {ALASAN_GERBANG_LABEL[kapasitas.alasanTertutup]} {TEKS_HUBUNGI_ADMIN}
            </AlertDescription>
          </Alert>
        )}
        <FilterChips
          renderLink={renderNavLink}
          label="Kelompok tiket"
          items={[
            { href: "/layanan", label: "Terbuka", active: kelompok === "TERBUKA" },
            { href: "/layanan?kelompok=ditutup", label: "Ditutup", active: kelompok === "DITUTUP" },
          ]}
        />
      </div>

      <DataTableCard
        footer={
          <AppTablePagination
            hideWhenSinglePage
            page={page}
            total={daftar.total}
            pageSize={UKURAN_HALAMAN}
            hrefForPage={(target) =>
              buildPageHref("/layanan", { kelompok: kelompokParam, page: String(page) }, "page", target)
            }
          />
        }
      >
        <Table className="table-polished">
          <TableHeader>
            <TableRow>
              <TableHead>Kode</TableHead>
              <TableHead>Jenis</TableHead>
              <TableHead>Judul</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="hidden md:table-cell">Diperbarui</TableHead>
              <TableHead className="text-right">
                <span className="sr-only">Aksi</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {daftar.rows.length === 0 && (
              <TableEmpty
                colSpan={6}
                title={kelompok === "TERBUKA" ? "Belum ada tiket terbuka" : "Belum ada tiket ditutup"}
                description={
                  bolehAjukan && kelompok === "TERBUKA"
                    ? "Gunakan tombol Ajukan untuk bertanya kepada petugas kepegawaian."
                    : undefined
                }
              />
            )}
            {daftar.rows.map((t) => (
              <TableRow key={t.id}>
                <TableCell className="font-mono text-xs">{kodePendek(t.id)}</TableCell>
                <TableCell>{labelJenisTiket(t)}</TableCell>
                <TableCell className="font-medium">{t.judul}</TableCell>
                <TableCell>
                  <div className="flex flex-col items-start gap-1">
                    <StatusBadge variant={statusTiketVariant(t.status)}>
                      {statusTiketLabel(t.status)}
                    </StatusBadge>
                    <span className="text-xs text-muted-foreground">
                      {labelMenunggu(t, "PEMILIK")}
                    </span>
                  </div>
                </TableCell>
                <TableCell className="hidden text-xs text-muted-foreground md:table-cell">
                  {fmtWaktuWita(t.updatedAt)}
                </TableCell>
                <TableCell className="text-right">
                  <RowDetail href={`/layanan/${t.id}`} label={`Buka tiket ${kodePendek(t.id)}`} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </DataTableCard>
    </div>
  );
}
