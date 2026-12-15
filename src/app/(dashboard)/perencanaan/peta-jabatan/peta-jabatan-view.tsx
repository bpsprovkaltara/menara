import Link from "next/link";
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
import { TableEmpty } from "@/presentation/components/ui/table-empty";
import type {
  PetaFormasi,
  PetaPegawai,
  PetaSatker,
} from "@/core/use-cases/abk/PetaJabatan";
import { JENIS_JABATAN_LABELS } from "@/shared/constants";
import { BadgeTooltip } from "@/presentation/components/ui/badge-tooltip";
import {
  DataTableCard,
} from "@/presentation/components/patterns/data-table-card";
import type { FormasiFormOptions } from "../formasi/formasi-form-drawer";
import { FormasiRowActions } from "../formasi/formasi-row-actions";
import { KepalaSatkerPanel } from "./kepala-satker-panel";

function gapClass(gap: number): string {
  if (gap < 0) return "text-destructive";
  if (gap > 0) return "text-warning";
  return "text-success";
}

function formatGap(gap: number): string {
  return gap > 0 ? `+${gap}` : String(gap);
}

function EmployeeIdentity({ employee }: { employee: PetaPegawai }) {
  return (
    <div className="min-w-0">
      <BadgeTooltip content={employee.namaLengkap}>
        <Link
          href={`/pegawai/${employee.id}`}
          className="inline-block max-w-[200px] truncate align-bottom font-medium text-primary hover:underline"
        >
          {employee.namaLengkap}
        </Link>
      </BadgeTooltip>
      <div className="mt-0.5 font-mono text-xs text-muted-foreground">
        {employee.nip}
      </div>
    </div>
  );
}

function AssignedEmployees({ employees }: { employees: PetaPegawai[] }) {
  if (employees.length === 0) {
    return <span className="text-sm text-muted-foreground">Belum terisi</span>;
  }

  return (
    <div className="space-y-2.5">
      {employees.map((employee) => (
        <div
          key={employee.id}
          className="flex min-w-0 flex-wrap items-start justify-between gap-2"
        >
          <EmployeeIdentity employee={employee} />
          <StatusBadge variant="approved">
            {employee.statusPengisian === "DEFINITIF"
              ? "Definitif"
              : employee.statusPengisian === "PENUGASAN"
                ? "Penugasan"
                : "Plt"}
          </StatusBadge>
        </div>
      ))}
    </div>
  );
}

function FormasiTable({
  rows,
  satkerId,
  tahun,
  adaFilter,
  formasiKepalaId,
  options,
}: {
  rows: PetaFormasi[];
  satkerId: string;
  tahun: number;
  /** Ada filter aktif — membedakan "tersaring habis" dari "memang belum ada". */
  adaFilter: boolean;
  /** Formasi yang ditandai sebagai jabatan kepala satker — diberi badge. */
  formasiKepalaId: string | null;
  options: FormasiFormOptions;
}) {
  const totals = rows.reduce(
    (acc, formasi) => ({
      kebutuhan: acc.kebutuhan + formasi.kebutuhan,
      existingAktual: acc.existingAktual + formasi.existingAktual,
      gapAktual: acc.gapAktual + formasi.gapAktual,
    }),
    { kebutuhan: 0, existingAktual: 0, gapAktual: 0 }
  );

  return (
    <div className="overflow-x-auto">
      {/* Muat di kartu pada desktop 1280px; di bawah itu tabel digeser dan Aksi menempel kanan. */}
      <Table className="table-polished min-w-[880px]">
        <TableHeader>
          <TableRow>
            <TableHead className="w-[26%]">Formasi Jabatan</TableHead>
            <TableHead className="w-[30%]">Pegawai Pengisi</TableHead>
            <TableHead className="text-center">Kebutuhan</TableHead>
            <TableHead className="text-center">Terisi</TableHead>
            <TableHead className="text-center">Gap</TableHead>
            <TableHead className="sticky right-0 z-10 whitespace-nowrap border-l border-border-subtle bg-surface-sunken text-right">
              Aksi
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.length === 0 && (
            <TableEmpty
              colSpan={6}
              title={
                adaFilter
                  ? "Tidak ada formasi yang cocok"
                  : "Belum ada formasi jabatan"
              }
              description={
                adaFilter
                  ? "Ubah atau reset filter untuk melihat formasi lainnya."
                  : "Tambah formasi lewat tombol “Tambah Formasi” di atas."
              }
            />
          )}
          {rows.map((formasi) => (
            <TableRow key={formasi.id}>
              <TableCell className="align-top">
                <Link
                  href={`/perencanaan/formasi/${formasi.id}`}
                  className="font-medium text-foreground hover:text-primary hover:underline"
                >
                  {formasi.namaJabatan}
                </Link>
                {formasi.id === formasiKepalaId && (
                  <StatusBadge variant="approved" className="ml-2 align-middle">
                    Kepala Satker
                  </StatusBadge>
                )}
                <div className="mt-1 text-xs text-muted-foreground">
                  {JENIS_JABATAN_LABELS[formasi.jenisJabatan]}
                  {formasi.jenjangJabatan
                    ? ` - ${formasi.jenjangJabatan}`
                    : ""}
                </div>
              </TableCell>
              <TableCell className="align-top">
                <AssignedEmployees employees={formasi.pegawai} />
              </TableCell>
              <TableCell className="text-center align-top font-medium tabular-nums">
                {formasi.adaKebutuhanTahunIni ? (
                  formasi.kebutuhan
                ) : (
                  <div>
                    <span aria-hidden>—</span>
                    <span className="sr-only">
                      Kebutuhan belum di-set untuk tahun {tahun}
                    </span>
                    <div className="mt-1 text-[11px] font-normal">
                      <Link
                        href={`/perencanaan/formasi/${formasi.id}/kebutuhan?tahun=${tahun}`}
                        aria-label={`Set kebutuhan ${formasi.namaJabatan} tahun ${tahun}`}
                        className="text-primary hover:underline"
                      >
                        Set Kebutuhan
                      </Link>
                    </div>
                  </div>
                )}
              </TableCell>
              <TableCell className="text-center align-top font-medium tabular-nums">
                {formasi.existingAktual}
              </TableCell>
              <TableCell
                className={`text-center align-top font-semibold tabular-nums ${gapClass(
                  formasi.gapAktual
                )}`}
              >
                {formatGap(formasi.gapAktual)}
              </TableCell>
              <TableCell className="sticky right-0 z-10 whitespace-nowrap border-l border-border-subtle bg-card align-top text-right">
                <FormasiRowActions
                  formasiId={formasi.id}
                  namaJabatan={formasi.namaJabatan}
                  options={options}
                  defaults={{ satkerId, jabatanId: formasi.jabatanId }}
                />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
        {rows.length > 0 && (
          <TableFooter>
            <TableRow>
              <TableCell colSpan={2} className="font-semibold">
                Total {rows.length} formasi
              </TableCell>
              <TableCell className="text-center font-semibold tabular-nums">
                {totals.kebutuhan}
              </TableCell>
              <TableCell className="text-center font-semibold tabular-nums">
                {totals.existingAktual}
              </TableCell>
              <TableCell
                className={`text-center font-semibold tabular-nums ${gapClass(
                  totals.gapAktual
                )}`}
              >
                {formatGap(totals.gapAktual)}
              </TableCell>
              {/* Sel menempel harus buram: lapisi warna kaki tabel (muted/50) di atas bg-card. */}
              <TableCell className="sticky right-0 z-10 border-l border-border-subtle bg-card bg-[linear-gradient(hsl(var(--muted)/0.5),hsl(var(--muted)/0.5))]" />
            </TableRow>
          </TableFooter>
        )}
      </Table>
    </div>
  );
}

function ExceptionList({
  title,
  description,
  employees,
  variant,
}: {
  title: string;
  description: string;
  employees: PetaPegawai[];
  variant: "pending" | "destructive" | "revised";
}) {
  if (employees.length === 0) return null;

  return (
    <div className="border-t border-border-subtle px-5 py-4">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-foreground">{title}</h3>
          <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>
        </div>
        <StatusBadge variant={variant}>{employees.length} pegawai</StatusBadge>
      </div>
      <div className="grid gap-x-6 gap-y-3 md:grid-cols-2 xl:grid-cols-3">
        {employees.map((employee) => (
          <div
            key={employee.id}
            className="flex min-w-0 items-start justify-between gap-3 border-b border-border-subtle pb-3 last:border-b-0"
          >
            <EmployeeIdentity employee={employee} />
            {employee.formasiAsal && (
              <div className="max-w-48 text-right text-xs text-destructive">
                {employee.formasiAsal.namaJabatan}
                <div className="mt-0.5 text-muted-foreground">
                  {employee.formasiAsal.satkerKode
                    ? `${employee.formasiAsal.satkerKode} - `
                    : ""}
                  {employee.formasiAsal.satkerNama}
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

export function PetaJabatanSatker({
  satker,
  tahun,
  adaFilter,
  tampilkanJudul = false,
  options,
}: {
  satker: PetaSatker;
  tahun: number;
  adaFilter: boolean;
  /** Tampilkan nama satker — dipakai saat hasil mencakup lebih dari satu satker. */
  tampilkanJudul?: boolean;
  options: FormasiFormOptions;
}) {
  return (
    <DataTableCard
      title={
        tampilkanJudul ? (
          <>
            <span className="font-mono text-xs text-muted-foreground">
              {satker.kode ?? "—"}
            </span>{" "}
            {satker.nama}
          </>
        ) : undefined
      }
    >
      <div className="border-b border-border-subtle px-4 py-3">
        <KepalaSatkerPanel
          satkerId={satker.id}
          satkerNama={satker.nama}
          namaKepala={satker.namaKepala}
          namaJabatanKepala={satker.namaJabatanKepala}
          alasanDriftKepala={satker.alasanDriftKepala}
        />
      </div>
      <FormasiTable
        rows={satker.formasi}
        satkerId={satker.id}
        tahun={tahun}
        adaFilter={adaFilter}
        formasiKepalaId={satker.formasiKepalaId}
        options={options}
      />
      <ExceptionList
        title="Belum Terpetakan"
        description="Pegawai aktif pada satker ini belum memiliki penugasan formasi efektif."
        employees={satker.belumTerpetakan}
        variant="pending"
      />
      <ExceptionList
        title="Konflik Satuan Kerja"
        description="Satker pada penugasan formasi berbeda dari satker pegawai saat ini."
        employees={satker.konflik}
        variant="destructive"
      />
      <ExceptionList
        title="Tugas Belajar"
        description="Pegawai berstatus tugas belajar ditampilkan di luar formasi ABK."
        employees={satker.tugasBelajar}
        variant="revised"
      />
      <ExceptionList
        title="Status Kepegawaian Tidak Lengkap"
        description="Lengkapi status kepegawaian sebelum pegawai dihitung sebagai tersedia untuk ABK."
        employees={satker.statusTidakLengkap}
        variant="pending"
      />
    </DataTableCard>
  );
}
