import Link from "next/link";
import {
  StatusBadge,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@bpsprovkaltara/design-system";
import type {
  PetaFormasi,
  PetaPegawai,
  PetaSatker,
} from "@/core/use-cases/abk/PetaJabatan";
import { JENIS_JABATAN_LABELS } from "@/shared/constants";

function gapClass(gap: number): string {
  if (gap > 0) return "text-destructive";
  if (gap < 0) return "text-warning";
  return "text-success";
}

function formatGap(gap: number): string {
  return gap > 0 ? `+${gap}` : String(gap);
}

function EmployeeIdentity({ employee }: { employee: PetaPegawai }) {
  return (
    <div className="min-w-0">
      <Link
        href={`/pegawai/${employee.id}`}
        className="font-medium text-primary hover:underline"
      >
        {employee.namaLengkap}
      </Link>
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

function FormasiTable({ rows }: { rows: PetaFormasi[] }) {
  if (rows.length === 0) return null;

  return (
    <div className="overflow-x-auto">
      <Table className="table-polished min-w-[880px]">
        <TableHeader>
          <TableRow>
            <TableHead className="w-[28%]">Formasi Jabatan</TableHead>
            <TableHead className="w-[32%]">Pegawai Pengisi</TableHead>
            <TableHead className="text-center">Kebutuhan</TableHead>
            <TableHead className="text-center">Manual</TableHead>
            <TableHead className="text-center">Aktual</TableHead>
            <TableHead className="text-center">Gap</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((formasi) => (
            <TableRow key={formasi.id}>
              <TableCell className="align-top">
                <Link
                  href={`/perencanaan/formasi/${formasi.id}`}
                  className="font-medium text-foreground hover:text-primary hover:underline"
                >
                  {formasi.namaJabatan}
                </Link>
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
              <TableCell className="text-center align-top font-medium">
                {formasi.kebutuhan}
              </TableCell>
              <TableCell className="text-center align-top text-muted-foreground">
                {formasi.existingManual}
              </TableCell>
              <TableCell className="text-center align-top font-medium">
                {formasi.existingAktual}
              </TableCell>
              <TableCell
                className={`text-center align-top font-semibold ${gapClass(
                  formasi.gapAktual
                )}`}
              >
                {formatGap(formasi.gapAktual)}
                {formasi.gapManual !== formasi.gapAktual && (
                  <div className="mt-1 text-[11px] font-normal text-muted-foreground">
                    Manual {formatGap(formasi.gapManual)}
                  </div>
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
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

export function PetaJabatanSatker({ satker }: { satker: PetaSatker }) {
  const totalAktual = satker.formasi.reduce(
    (total, formasi) => total + formasi.existingAktual,
    0
  );
  const totalKebutuhan = satker.formasi.reduce(
    (total, formasi) => total + formasi.kebutuhan,
    0
  );

  return (
    <section className="overflow-hidden rounded-lg border border-border-subtle bg-card shadow-elevation-1">
      <header className="flex flex-col gap-2 border-b border-border-subtle bg-surface-sunken px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="text-xs font-semibold text-content-tertiary">
            {satker.kode ?? "SATKER"}
          </div>
          <h2 className="mt-0.5 text-base font-semibold text-foreground">
            {satker.nama}
          </h2>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="rounded bg-background px-2 py-1 text-muted-foreground">
            {satker.formasi.length} formasi
          </span>
          <span className="rounded bg-background px-2 py-1 text-muted-foreground">
            {totalAktual}/{totalKebutuhan} pegawai
          </span>
        </div>
      </header>

      <FormasiTable rows={satker.formasi} />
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
    </section>
  );
}
