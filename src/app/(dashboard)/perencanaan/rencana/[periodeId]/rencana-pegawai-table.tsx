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
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/presentation/components/ui/tooltip";
import { CircleAlert } from "lucide-react";
import { JENIS_RENCANA_LABELS } from "@/shared/constants";
import { JenisRencana } from "@/generated/prisma/enums";
import { type RencanaFormOptions } from "../rencana-form-drawer";
import { RencanaRowActions } from "../rencana-row-actions";
import { RencanaAddTrigger } from "../rencana-add-trigger";
import { LogOut } from "lucide-react";

const JENIS_BADGE_STYLES: Record<JenisRencana, string> = {
  [JenisRencana.PROMOSI]: "border-blue-200 bg-blue-50 text-blue-700",
  [JenisRencana.PEGAWAI_BARU]: "border-emerald-200 bg-emerald-50 text-emerald-700",
  [JenisRencana.MUTASI]: "border-amber-200 bg-amber-50 text-amber-700",
  [JenisRencana.KELUAR]: "border-red-200 bg-red-50 text-red-700",
};

function JenisRencanaBadge({ jenis }: { jenis: JenisRencana }) {
  return (
    <span className={`${JENIS_BADGE_STYLES[jenis]} inline-flex shrink-0 items-center rounded-md border px-2 py-0.5 text-xs font-semibold uppercase tracking-wide`}>
      {JENIS_RENCANA_LABELS[jenis]}
    </span>
  );
}

/** Rencana "Pengadaan" (`PEGAWAI_BARU`) — tidak melekat ke pegawai manapun,
 * dirender sebagai baris "semu" di tabel yang sama (lihat `pengadaanRows`). */
export interface PengadaanRow {
  id: string;
  jumlah: number;
  catatan: string | null;
  tanggalEfektif: Date | null;
  realisasiPada: Date | null;
  formasiJabatanId: string;
  formasiNama: string;
  satkerNama: string;
}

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

export interface SaranPromosiEntry {
  jenjangSekarangNama: string;
  jenjangTujuanNama: string;
  formasiTujuanId: string | null;
  periodeUsulanKp: { id: string; nama: string } | null;
}

function RencanaCard({
  jenis,
  title,
  children,
}: {
  jenis: JenisRencana;
  /** Jabatan tujuan — tampil sebagai tooltip pada ikon di samping badge,
   * bukan teks, agar tinggi/lebar kartu seragam di semua jenis rencana. */
  title: string;
  children?: React.ReactNode;
}) {
  return (
    <TooltipProvider delayDuration={200}>
      {/* Ukuran tetap (w-60) agar semua kartu — apa pun jenisnya — identik;
          satu-satunya konten variabel (jabatan tujuan) hidup di tooltip. */}
      <div className="flex w-40 flex-col gap-1.5 rounded-lg border border-slate-200 bg-white p-2.5 shadow-sm">
        <div className="flex items-center justify-between gap-2">
          <JenisRencanaBadge jenis={jenis} />
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                className="-m-1 flex items-center rounded p-1 text-slate-500 transition-[color,background-color,transform] duration-fast ease-out hover:bg-slate-100 hover:text-slate-700 active:scale-95"
                aria-label={`Jabatan tujuan: ${title}`}
              >
                <CircleAlert className="h-3.5 w-3.5" />
              </button>
            </TooltipTrigger>
            <TooltipContent side="top">{title}</TooltipContent>
          </Tooltip>
        </div>
        {children}
      </div>
    </TooltipProvider>
  );
}

function pengadaanDefaults(r: PengadaanRow) {
  return {
    jumlah: r.jumlah,
    tanggalEfektif: r.tanggalEfektif ? r.tanggalEfektif.toISOString().slice(0, 10) : "",
    catatan: r.catatan ?? "",
  };
}

export function RencanaPegawaiTable({
  pegawaiRows,
  rencanaByPegawaiId,
  saranByPegawaiId,
  pengadaanRows,
  formOptions,
  periodeId,
  tahunPeriode,
  periodeFinalized,
  canWrite,
}: {
  pegawaiRows: PegawaiRow[];
  rencanaByPegawaiId: Map<string, RencanaBadge[]>;
  saranByPegawaiId: Map<string, SaranPromosiEntry>;
  /** Baris "semu" rencana pengadaan (tanpa pegawai) — kosongkan bila bukan halaman 1 / sedang mencari. */
  pengadaanRows: PengadaanRow[];
  formOptions: RencanaFormOptions | null;
  periodeId: string;
  tahunPeriode: number;
  periodeFinalized: boolean;
  canWrite: boolean;
}) {
  const totalBaris = pengadaanRows.length + pegawaiRows.length;

  return (
    <Table className="table-polished table-compact">
      <TableHeader>
        <TableRow>
          <TableHead>Pegawai</TableHead>
          <TableHead>Jabatan / Satuan Kerja</TableHead>
          <TableHead>Rencana di Periode Ini</TableHead>
          {canWrite && <TableHead className="w-16 min-w-16" />}
        </TableRow>
      </TableHeader>
      <TableBody>
        {totalBaris === 0 && (
          <TableEmpty
            colSpan={canWrite ? 4 : 3}
            title="Tidak ada pegawai yang cocok"
            description="Coba ubah pencarian atau pilih satuan kerja lain."
          />
        )}

        {pengadaanRows.map((r) => (
          <TableRow key={`pengadaan-${r.id}`}>
            <TableCell>
              <div className="font-medium italic text-muted-foreground">Slot baru</div>
              <div className="text-xs text-muted-foreground">{r.formasiNama}</div>
            </TableCell>
            <TableCell className="text-muted-foreground">{r.satkerNama}</TableCell>
            <TableCell className="align-middle">
              <RencanaCard
                jenis={JenisRencana.PEGAWAI_BARU}
                title={`${r.formasiNama} (${r.jumlah})`}
              >
                {canWrite && (
                  <RencanaRowActions
                    id={r.id}
                    jenis={JenisRencana.PEGAWAI_BARU}
                    ringkasan={`Pengadaan — ${r.formasiNama} (${r.jumlah})`}
                    sudahTerealisasi={r.realisasiPada !== null}
                    periodeFinalized={periodeFinalized}
                    defaults={pengadaanDefaults(r)}
                  />
                )}
              </RencanaCard>
            </TableCell>
            {canWrite && <TableCell className="text-right align-middle" />}
          </TableRow>
        ))}

        {pegawaiRows.map((p) => {
          const rencana = rencanaByPegawaiId.get(p.id) ?? [];
          const saran = saranByPegawaiId.get(p.id);
          // Domain sengaja tidak membatasi satu-rencana-per-pegawai (mis.
          // Promosi + Mutasi berbarengan tetap sah) — tombol hanya
          // disembunyikan untuk kasus yang memang tidak masuk akal:
          // pegawai yang sudah direncanakan Keluar di periode ini.
          const sudahKeluar = rencana.some((r) => r.jenis === JenisRencana.KELUAR);
          return (
            <TableRow key={p.id}>
              <TableCell>
                <div className="font-medium text-foreground">{p.namaLengkap}</div>
                <div className="text-xs text-muted-foreground">{p.nip}</div>
              </TableCell>
              <TableCell className="text-muted-foreground">
                <div>{p.jabatan ?? "—"}</div>
                <div className="text-xs">{p.unitKerjaNama}</div>
                {saran && (
                  <div className="mt-1 inline-block rounded bg-warning/15 px-1.5 py-0.5 text-xs font-medium text-warning">
                    Kandidat Promosi → {saran.jenjangTujuanNama}
                    {saran.periodeUsulanKp && ` · usul ${saran.periodeUsulanKp.nama}`}
                  </div>
                )}
              </TableCell>
              <TableCell className="align-middle">
                {rencana.length === 0 ? (
                  <span className="text-sm text-muted-foreground">Belum ada rencana</span>
                ) : (
                  /* m-0 p-0: preflight Tailwind v4 tidak lagi mereset
                     margin/padding list — tanpa ini, ul mendapat
                     padding-inline-start 40px bawaan browser dan semua kartu
                     di dalamnya bergeser relatif terhadap kartu Slot Baru. */
                  <ul className="m-0 space-y-2 p-0">
                    {rencana.map((r) => (
                      <li key={r.id}>
                        <RencanaCard
                          jenis={r.jenis}
                          title={
                            r.formasiNama
                              ? r.formasiNama
                              : "Keluar dari instansi"
                          }
                        >
                          {canWrite && (
                            <RencanaRowActions
                              id={r.id}
                              jenis={r.jenis}
                              ringkasan={`${JENIS_RENCANA_LABELS[r.jenis]} — ${p.namaLengkap}${r.formasiNama ? ` → ${r.formasiNama}` : ""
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
                        </RencanaCard>
                      </li>
                    ))}
                  </ul>
                )}
              </TableCell>
              {canWrite && (
                <TableCell className="text-right align-middle">
                  {formOptions && !periodeFinalized && (
                    sudahKeluar ? (
                      <span
                        className="inline-flex items-center"
                        title="Sudah direncanakan keluar"
                        aria-label="Sudah direncanakan keluar"
                      >
                        <LogOut className="h-4 w-4 text-slate-300" />
                      </span>
                    ) : (
                      <RencanaAddTrigger
                        hasRencana={rencana.length > 0}
                        options={formOptions}
                        periodeId={periodeId}
                        tahunPeriode={tahunPeriode}
                        lockedPegawai={{ id: p.id, nama: p.namaLengkap, nip: p.nip }}
                        title="Buat Rencana Penugasan"
                        description={`Untuk ${p.namaLengkap}. Field bertanda * wajib.`}
                        initial={
                          saran
                            ? {
                              jenis: JenisRencana.PROMOSI,
                              formasiJabatanId: saran.formasiTujuanId ?? "",
                            }
                            : undefined
                        }
                      />
                    )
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
