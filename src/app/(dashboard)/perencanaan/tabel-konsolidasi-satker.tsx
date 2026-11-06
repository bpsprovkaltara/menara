import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/presentation/components/ui/table";
import { TableEmpty } from "@/presentation/components/ui/table-empty";
import {
  DataTableCard,
} from "@/presentation/components/patterns/data-table-card";

import { SelisihBadge } from "@/presentation/components/app/selisih-badge";
import type { SatkerKonsolidasi } from "./abk-presenters";
import { RowDetail } from "@/presentation/lib/ds-link";

/**
 * Tabel konsolidasi Satker & Jabatan: satu baris per satuan kerja dengan
 * agregat gap. Breakdown per jabatan (kebutuhan, terisi, gap) ada di Peta
 * Jabatan — halaman ini cuma agregat + tautan drill.
 *
 * Ringkasan se-provinsi hidup di `InsightBand` di atas kartu ini (standar
 * lintas modul) — lihat `page.tsx`. Kartu ini sengaja tanpa
 * `title`/`description`/`action`: breakdown ada di baris-barisnya sendiri.
 */
export function TabelKonsolidasiSatker({
  rows,
  tahun,
}: {
  rows: SatkerKonsolidasi[];
  tahun: number | null;
}) {
  const suffixTahun = tahun == null ? "" : `&tahun=${tahun}`;
  const drillSatker = (satkerId: string) =>
    `/perencanaan/peta-jabatan?satkerId=${satkerId}${suffixTahun}`;

  return (
    <DataTableCard>
      <Table className="table-polished">
        <TableHeader>
          <TableRow>
            <TableHead>Satuan Kerja</TableHead>
            <TableHead className="w-24 text-right">Kebutuhan</TableHead>
            <TableHead className="w-24 text-right">Tersedia</TableHead>
            <TableHead className="w-24 text-right">Terpetakan</TableHead>
            <TableHead className="w-24 text-center">Selisih</TableHead>
            <TableHead className="w-10">
              <span className="sr-only">Aksi</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.length === 0 && (
            <TableEmpty
              colSpan={6}
              title="Belum ada data ABK"
              description="Tetapkan angka kebutuhan tahunan lewat Peta Jabatan untuk mulai menganalisis beban kerja."
            />
          )}
          {rows.map((row) => (
            <TableRow key={row.satkerId}>
              <TableCell>
                <span className="font-medium text-foreground">
                  {row.satkerNama}
                </span>
                {row.satkerKode && (
                  <span className="block text-xs text-content-tertiary">
                    {row.satkerKode}
                  </span>
                )}
              </TableCell>
              <TableCell className="text-right tabular-nums text-content-secondary">
                {row.kebutuhan}
              </TableCell>
              <TableCell className="text-right tabular-nums text-content-secondary">
                {row.pegawaiTersedia}
              </TableCell>
              <TableCell className="text-right tabular-nums text-content-secondary">
                {row.terpetakanFormasi}
              </TableCell>
              <TableCell className="text-center">
                <SelisihBadge selisih={row.selisihRiil} />
              </TableCell>
              <TableCell>
                <RowDetail
                  href={drillSatker(row.satkerId)}
                  label={`Buka Peta Jabatan ${row.satkerNama}`}
                />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </DataTableCard>
  );
}
