import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableEmpty,
} from "@bpsprovkaltara/design-system";
import { JENIS_RENCANA_LABELS } from "@/shared/constants";
import { RencanaFormDrawer, type RencanaFormOptions } from "../rencana-form-drawer";
import { RencanaRowActions } from "../rencana-row-actions";
import type { JenisRencana } from "@/generated/prisma/enums";

export interface PegawaiRow {
  id: string;
  namaLengkap: string;
  nip: string;
  jabatan: string | null;
  unitKerjaNama: string;
}

export interface RencanaBadge {
  id: string;
  jenis: JenisRencana;
  formasiNama: string | null;
  jumlah: number;
  catatan: string | null;
  tanggalEfektif: Date | null;
  realisasiPada: Date | null;
}

export function RencanaPegawaiTable({
  pegawaiRows,
  rencanaByPegawaiId,
  formOptions,
  periodeId,
  tahunPeriode,
  periodeFinalized,
  canWrite,
}: {
  pegawaiRows: PegawaiRow[];
  rencanaByPegawaiId: Map<string, RencanaBadge[]>;
  formOptions: RencanaFormOptions | null;
  periodeId: string;
  tahunPeriode: number;
  periodeFinalized: boolean;
  canWrite: boolean;
}) {
  return (
    <Table className="table-polished">
      <TableHeader>
        <TableRow>
          <TableHead>Pegawai</TableHead>
          <TableHead>Jabatan / Satuan Kerja</TableHead>
          <TableHead>Rencana di Periode Ini</TableHead>
          {canWrite && <TableHead className="w-px" />}
        </TableRow>
      </TableHeader>
      <TableBody>
        {pegawaiRows.length === 0 && (
          <TableEmpty
            colSpan={canWrite ? 4 : 3}
            title="Tidak ada pegawai yang cocok"
            description="Coba ubah pencarian atau pilih satuan kerja lain."
          />
        )}
        {pegawaiRows.map((p) => {
          const rencana = rencanaByPegawaiId.get(p.id) ?? [];
          return (
            <TableRow key={p.id}>
              <TableCell>
                <div className="font-medium text-foreground">{p.namaLengkap}</div>
                <div className="text-xs text-muted-foreground">{p.nip}</div>
              </TableCell>
              <TableCell className="text-muted-foreground">
                <div>{p.jabatan ?? "—"}</div>
                <div className="text-xs">{p.unitKerjaNama}</div>
              </TableCell>
              <TableCell>
                {rencana.length === 0 ? (
                  <span className="text-sm text-muted-foreground">Belum ada rencana</span>
                ) : (
                  <ul className="space-y-2">
                    {rencana.map((r) => (
                      <li
                        key={r.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border-subtle bg-surface-sunken px-2.5 py-1.5"
                      >
                        <div className="text-sm">
                          <span className="font-medium text-foreground">
                            {JENIS_RENCANA_LABELS[r.jenis]}
                          </span>
                          {r.formasiNama && (
                            <span className="text-muted-foreground"> → {r.formasiNama}</span>
                          )}
                          {r.realisasiPada && (
                            <span className="ml-2 inline-block rounded bg-success/15 px-1.5 py-0.5 text-xs font-medium text-success">
                              terealisasi
                            </span>
                          )}
                        </div>
                        {canWrite && (
                          <RencanaRowActions
                            id={r.id}
                            jenis={r.jenis}
                            ringkasan={`${JENIS_RENCANA_LABELS[r.jenis]} — ${p.namaLengkap}${
                              r.formasiNama ? ` → ${r.formasiNama}` : ""
                            }`}
                            sudahTerealisasi={r.realisasiPada !== null}
                            periodeFinalized={periodeFinalized}
                            defaults={{
                              jumlah: r.jumlah,
                              tanggalEfektif: r.tanggalEfektif
                                ? r.tanggalEfektif.toISOString().slice(0, 10)
                                : "",
                              catatan: r.catatan ?? "",
                            }}
                          />
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </TableCell>
              {canWrite && (
                <TableCell className="text-right">
                  {formOptions && !periodeFinalized && (
                    <RencanaFormDrawer
                      options={formOptions}
                      periodeId={periodeId}
                      tahunPeriode={tahunPeriode}
                      lockedPegawai={{ id: p.id, nama: p.namaLengkap, nip: p.nip }}
                      title="Buat Rencana Penugasan"
                      description={`Untuk ${p.namaLengkap}. Field bertanda * wajib.`}
                    />
                  )}
                </TableCell>
              )}
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}
