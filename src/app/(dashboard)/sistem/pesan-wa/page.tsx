import { AppRole } from "@/generated/prisma/enums";
import { requirePageRole } from "@/shared/lib/authz";
import { resolveDaftarPesanWaGagalUseCase } from "@/application/composition/pesan-wa";
import { kodePendek, statusTiketLabel } from "@/shared/constants/layanan";
import { alasanPesanWa } from "@/shared/constants/pesan-wa";
import { parsePageParam } from "@/shared/utils/pagination";
import { Alert, AlertDescription } from "@/presentation/components/ui/alert";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/presentation/components/ui/table";
import { TableEmpty } from "@/presentation/components/ui/table-empty";
import { DataTableCard } from "@/presentation/components/patterns/data-table-card";
import { AppTablePagination } from "@/presentation/lib/ds-link";

const PAGE_SIZE = 30;
const waktuId = new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Makassar" });

export default async function PesanWaPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  await requirePageRole([AppRole.SUPER_ADMIN]);
  const page = parsePageParam((await searchParams).page);
  const { dikonfigurasi, rows, total } = await resolveDaftarPesanWaGagalUseCase().execute({ page, pageSize: PAGE_SIZE });

  return (
    <div className="space-y-4">
      <h1 className="sr-only">WhatsApp Tiket Layanan yang Gagal</h1>
      {!dikonfigurasi ? (
        <Alert variant="warning">
          <AlertDescription>
            Pengiriman WhatsApp belum dikonfigurasi. Isi NEW_REMINDER_BASE_URL, NEW_REMINDER_API_KEY, dan
            NEW_REMINDER_WEBHOOK_SECRET di environment aplikasi.
          </AlertDescription>
        </Alert>
      ) : null}
      <DataTableCard
        footer={
          <AppTablePagination
            hideWhenSinglePage
            page={page}
            total={total}
            pageSize={PAGE_SIZE}
            hrefForPage={(target) => `/sistem/pesan-wa?page=${target}`}
          />
        }
      >
        <Table className="table-polished">
          <TableHeader>
            <TableRow>
              <TableHead>Waktu</TableHead>
              <TableHead>Tiket</TableHead>
              <TableHead>Penerima</TableHead>
              <TableHead>Pemberitahuan</TableHead>
              <TableHead>Alasan gagal</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 ? (
              <TableEmpty colSpan={5} title="Tidak ada pengiriman yang gagal." />
            ) : (
              rows.map((r) => (
                <TableRow key={r.id}>
                  <TableCell className="whitespace-nowrap text-muted-foreground">{waktuId.format(r.createdAt)} WITA</TableCell>
                  <TableCell className="tabular-nums">{kodePendek(r.tiketId)}</TableCell>
                  <TableCell>{r.pemilikNama}</TableCell>
                  <TableCell>{r.statusTiket ? `Status: ${statusTiketLabel(r.statusTiket)}` : "Balasan petugas"}</TableCell>
                  <TableCell className="min-w-56 whitespace-normal">{alasanPesanWa(r.alasan, r.status)}</TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </DataTableCard>
    </div>
  );
}
