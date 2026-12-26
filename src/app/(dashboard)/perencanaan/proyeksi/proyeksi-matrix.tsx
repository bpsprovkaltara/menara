"use client";

import { useState } from "react";
import Link from "next/link";
import { Card } from "@/presentation/components/ui/card";
import { StatusBadge } from "@/presentation/components/ui/status-badge";
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/presentation/components/ui/table";
import type { ProyeksiSatker } from "@/core/use-cases/abk/ProyeksiPerencanaan";

function selisihClass(selisih: number): string {
  if (selisih < 0) return "text-destructive";
  if (selisih > 0) return "text-warning";
  return "text-success";
}

function formatSelisih(selisih: number): string {
  return selisih > 0 ? `+${selisih}` : String(selisih);
}

export function ProyeksiMatrix({
  satker,
  tahunKolom,
}: {
  satker: ProyeksiSatker;
  tahunKolom: number[];
}) {
  const [selected, setSelected] = useState<{ formasiId: string; tahun: number } | null>(
    null
  );

  const selectedFormasi = satker.formasi.find((f) => f.id === selected?.formasiId);
  const selectedSel = selected ? (selectedFormasi?.perTahun[selected.tahun] ?? null) : null;

  return (
    <div className="space-y-4">
      <div className="overflow-x-auto">
        <Table className="table-polished min-w-[720px]">
          <TableHeader>
            <TableRow>
              <TableHead>Formasi Jabatan</TableHead>
              {tahunKolom.map((tahun) => (
                <TableHead key={tahun} className="text-center">
                  {tahun}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {satker.formasi.length === 0 && (
              <TableRow>
                <TableCell
                  colSpan={tahunKolom.length + 1}
                  className="py-6 text-center text-sm text-muted-foreground"
                >
                  Belum ada formasi pada satuan kerja ini.
                </TableCell>
              </TableRow>
            )}
            {satker.formasi.map((formasi) => (
              <TableRow key={formasi.id}>
                <TableCell className="align-top">
                  <div className="font-medium text-foreground">{formasi.namaJabatan}</div>
                  {formasi.jenjangJabatan && (
                    <div className="text-xs text-muted-foreground">
                      {formasi.jenjangJabatan}
                    </div>
                  )}
                </TableCell>
                {tahunKolom.map((tahun) => {
                  const sel = formasi.perTahun[tahun];
                  if (!sel) {
                    return (
                      <TableCell
                        key={tahun}
                        className="text-center text-muted-foreground"
                      >
                        —
                      </TableCell>
                    );
                  }
                  const selisih = sel.proyeksiTerisi - sel.kebutuhan;
                  const isActive =
                    selected?.formasiId === formasi.id && selected.tahun === tahun;
                  return (
                    <TableCell key={tahun} className="p-0 text-center">
                      <button
                        type="button"
                        aria-pressed={isActive}
                        aria-label={`${formasi.namaJabatan} tahun ${tahun}: ${sel.proyeksiTerisi} dari ${sel.kebutuhan} terisi`}
                        onClick={() =>
                          setSelected(isActive ? null : { formasiId: formasi.id, tahun })
                        }
                        className={`w-full px-3 py-2 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset ${
                          isActive ? "bg-primary/10" : "hover:bg-surface-sunken"
                        }`}
                      >
                        <span className="font-semibold tabular-nums">
                          {sel.proyeksiTerisi}
                        </span>
                        <span className="text-muted-foreground"> / {sel.kebutuhan}</span>
                        <div className={`text-xs font-medium tabular-nums ${selisihClass(selisih)}`}>
                          {formatSelisih(selisih)}
                        </div>
                      </button>
                    </TableCell>
                  );
                })}
              </TableRow>
            ))}
          </TableBody>
          {satker.formasi.length > 0 && (
            <TableFooter>
              <TableRow>
                <TableCell className="font-semibold text-foreground">
                  Belum terpetakan
                </TableCell>
                {tahunKolom.map((tahun) => (
                  <TableCell key={tahun} className="text-center tabular-nums">
                    {satker.footerPerTahun[tahun]?.belumTerpetakan ?? 0}
                  </TableCell>
                ))}
              </TableRow>
              <TableRow>
                <TableCell className="font-semibold text-foreground">Data konflik</TableCell>
                {tahunKolom.map((tahun) => (
                  <TableCell key={tahun} className="text-center tabular-nums">
                    {satker.footerPerTahun[tahun]?.konflik ?? 0}
                  </TableCell>
                ))}
              </TableRow>
            </TableFooter>
          )}
        </Table>
      </div>

      {selected && selectedSel && (
        <Card className="p-4">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-foreground">
              {selectedFormasi?.namaJabatan} — {selected.tahun}
            </h3>
            <button
              type="button"
              onClick={() => setSelected(null)}
              className="text-xs text-muted-foreground transition-colors duration-fast ease-out hover:text-foreground hover:underline"
            >
              Tutup
            </button>
          </div>
          {selectedSel.detail.orang.length === 0 && selectedSel.detail.anonim.length === 0 ? (
            <p className="text-sm text-muted-foreground">Belum ada yang mengisi formasi ini.</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {selectedSel.detail.orang.map((orang) => (
                <li
                  key={orang.pegawaiId}
                  className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle pb-2 last:border-b-0"
                >
                  <span className="min-w-0">
                    <Link
                      href={`/pegawai/${orang.pegawaiId}`}
                      className="font-medium text-primary hover:underline"
                    >
                      {orang.namaLengkap}
                    </Link>
                    <span className="ml-2 font-mono text-xs text-muted-foreground">
                      {orang.nip}
                    </span>
                  </span>
                  {orang.asal === "rencana" && orang.periodeId ? (
                    <Link
                      href={`/perencanaan/rencana/${orang.periodeId}`}
                      className="hover:underline"
                    >
                      <StatusBadge variant="revised">Dari rencana</StatusBadge>
                    </Link>
                  ) : (
                    <StatusBadge variant={orang.asal === "rencana" ? "revised" : "approved"}>
                      {orang.asal === "rencana" ? "Dari rencana" : "Aktual"}
                    </StatusBadge>
                  )}
                </li>
              ))}
              {selectedSel.detail.anonim.map((slot, index) => (
                <li
                  key={`${slot.rencanaId}-${index}`}
                  className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle pb-2 last:border-b-0"
                >
                  <span className="text-muted-foreground">Slot anonim (pegawai baru)</span>
                  <StatusBadge variant="revised">{slot.jumlah} kepala</StatusBadge>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}
    </div>
  );
}
