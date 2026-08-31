"use client";

import { Fragment, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, ChevronRight } from "lucide-react";
import {
  Button,
  StatusBadge,
  Table,
  TableBody,
  TableCell,
  TableEmpty,
  TableHead,
  TableHeader,
  TableRow,
  cn,
} from "@bpsprovkaltara/design-system";
import { DataTableCard } from "@/components/ui/data-table-card";
import { RowDetailLink } from "@/components/ui/row-detail-link";
import { SelisihBadge } from "@/components/ui/selisih-badge";
import type { SatkerKonsolidasi } from "./abk-presenters";

/**
 * Tabel konsolidasi Satker & Jabatan: satu baris per satuan kerja dengan agregat
 * gap, dan — untuk satker yang existing manual-nya belum cocok dengan penugasan
 * aktual — baris jabatan yang perlu divalidasi bisa dibuka di bawahnya. Tiap
 * baris jabatan punya aksi langsung ke Peta Jabatan yang sudah terfilter.
 *
 * Menggantikan pasangan tabel lama "Selisih per Satuan Kerja" + "Validasi
 * Existing". Tanpa search (≤7 satker) dan tanpa paginasi (jabatan bermasalah
 * dinested per satker).
 *
 * Ringkasan se-provinsi hidup di `InsightBand` di atas kartu ini (standar
 * lintas modul) — lihat `page.tsx`. Kartu ini sengaja tanpa
 * `title`/`description`/`action`: breakdown per satuan kerja sudah ada di
 * baris-barisnya sendiri, termasuk badge "N perlu validasi" per satker, jadi
 * header kartu hanya akan jadi label kosong di atas isinya.
 */
export function TabelKonsolidasiSatker({
  rows,
  tahun,
}: {
  rows: SatkerKonsolidasi[];
  tahun: number | null;
}) {
  const [terbuka, setTerbuka] = useState<Set<string>>(new Set());
  const toggle = (satkerId: string) =>
    setTerbuka((prev) => {
      const next = new Set(prev);
      if (next.has(satkerId)) next.delete(satkerId);
      else next.add(satkerId);
      return next;
    });

  const suffixTahun = tahun == null ? "" : `&tahun=${tahun}`;
  const drillSatker = (satkerId: string) =>
    `/perencanaan/peta-jabatan?satkerId=${satkerId}${suffixTahun}`;
  const drillJabatan = (satkerId: string, namaJabatan: string) =>
    `/perencanaan/peta-jabatan?satkerId=${satkerId}&search=${encodeURIComponent(
      namaJabatan,
    )}${suffixTahun}`;

  return (
    <DataTableCard>
      <Table className="table-polished">
        <TableHeader>
          <TableRow>
            <TableHead>Satuan Kerja / Jabatan</TableHead>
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
          {rows.map((row) => {
            const adaMasalah = row.jabatanBermasalah.length > 0;
            const isOpen = terbuka.has(row.satkerId);
            return (
              <Fragment key={row.satkerId}>
                <TableRow>
                  <TableCell>
                    {adaMasalah ? (
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        onClick={() => toggle(row.satkerId)}
                        className="group flex items-center gap-2 rounded text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                      >
                        <ChevronRight
                          className={cn(
                            "h-4 w-4 shrink-0 text-content-tertiary transition-transform",
                            isOpen && "rotate-90",
                          )}
                          aria-hidden
                        />
                        <span className="min-w-0">
                          <span className="font-medium text-foreground">
                            {row.satkerNama}
                          </span>
                          {row.satkerKode && (
                            <span className="block text-xs text-content-tertiary">
                              {row.satkerKode}
                            </span>
                          )}
                        </span>
                        <StatusBadge
                          variant="pending"
                          className="ml-1 shrink-0"
                        >
                          {row.jabatanBermasalah.length} perlu validasi
                        </StatusBadge>
                      </button>
                    ) : (
                      <div className="pl-6">
                        <span className="font-medium text-foreground">
                          {row.satkerNama}
                        </span>
                        {row.satkerKode && (
                          <span className="block text-xs text-content-tertiary">
                            {row.satkerKode}
                          </span>
                        )}
                      </div>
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
                    <RowDetailLink
                      href={drillSatker(row.satkerId)}
                      label={`Buka Peta Jabatan ${row.satkerNama}`}
                    />
                  </TableCell>
                </TableRow>

                {isOpen &&
                  row.jabatanBermasalah.map((j) => (
                    <TableRow
                      key={j.formasiJabatanId}
                      className="bg-surface-sunken/60"
                    >
                      <TableCell>
                        <div className="pl-8">
                          <span className="text-sm text-content-primary">
                            {j.namaJabatan}
                          </span>
                          <span className="block text-xs text-content-tertiary">
                            tercatat {j.existingTercatat} · aktual{" "}
                            {j.penugasanAktif}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell colSpan={3} />
                      <TableCell className="text-center">
                        <SelisihBadge selisih={j.selisih} />
                      </TableCell>
                      <TableCell>
                        <Button asChild variant="ghost" size="icon-sm">
                          <Link
                            href={drillJabatan(row.satkerId, j.namaJabatan)}
                            aria-label={`Selesaikan di Peta Jabatan: ${j.namaJabatan} — ${row.satkerNama}`}
                            title={`Selesaikan di Peta Jabatan: ${j.namaJabatan}`}
                          >
                            <ArrowUpRight className="h-4 w-4" />
                          </Link>
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
              </Fragment>
            );
          })}
        </TableBody>
      </Table>
    </DataTableCard>
  );
}
