import { prisma } from "@/infrastructure/database/prisma/client";
import { requirePageRole } from "@/shared/lib/authz";
import { AdminRole } from "@/generated/prisma/client";
import {
  Card,
  StatusBadge,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@bpsprovkaltara/design-system";
import { PageHeader } from "@/components/ui/page-header";
import { LinkButton } from "@/components/ui/link-button";
import { TableEmpty } from "@/components/ui/table-empty";
import { SearchX } from "lucide-react";
import { StatusChips } from "./status-chips";
import {
  statusUsulanVariant,
  statusUsulanLabel,
  statusDokumenVariant,
  statusUjiKompetensiVariant,
} from "./status-variants";
import {
  DeleteUsulanButton,
  EditUsulanDialog,
  UbahStatusDialog,
} from "./usulan-actions";

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

function fmtDate(d: Date): string {
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(d);
}


export default async function UsulanKenaikanPangkatPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  await requirePageRole([AdminRole.SUPER_ADMIN, AdminRole.HR_ADMIN, AdminRole.HR_VIEWER]);

  const sp = await searchParams;
  const statusFilter =
    typeof sp.status === "string" && sp.status ? sp.status : undefined;

  const [usulan, periodes, golongan] = await Promise.all([
    prisma.usulanKenaikanPangkat.findMany({
      where: { ...(statusFilter && { statusUsulan: statusFilter as never }) },
      include: {
        pegawai: { select: { namaLengkap: true, nip: true } },
        golonganAwal: { select: { kode: true } },
        golonganTujuan: { select: { kode: true } },
        periode: { select: { nama: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.periodeKenaikanPangkat.findMany({
      where: { aktif: true },
      orderBy: { tanggalEfektif: "asc" },
      select: { id: true, nama: true },
    }),
    prisma.golongan.findMany({
      orderBy: { batasBawah: "asc" },
      select: { id: true, kode: true },
    }),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Usulan Kenaikan Pangkat"
        description={`Kelola workflow usulan kenaikan pangkat dari draft hingga diusulkan — ${usulan.length} usulan.`}
        action={
          <div className="flex items-center gap-2">
            <LinkButton variant="outline" href="/kenaikan-pangkat">
              ← Kenaikan Pangkat
            </LinkButton>
          </div>
        }
      />

      <StatusChips statusAktif={statusFilter} />

      <Card className="overflow-x-auto rounded-2xl border-border-subtle p-0 shadow-elevation-1">
        <Table className="table-polished">
            <TableHeader>
              <TableRow>
                <TableHead>Pegawai</TableHead>
                <TableHead>Gol. Awal → Tujuan</TableHead>
                <TableHead className="text-right">AK Saat Usul</TableHead>
                <TableHead>AK</TableHead>
                <TableHead>Dokumen</TableHead>
                <TableHead>Uji Kompetensi</TableHead>
                <TableHead>Status Usulan</TableHead>
                <TableHead>Periode</TableHead>
                <TableHead>Dibuat</TableHead>
                <TableHead className="text-right">Aksi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {usulan.length === 0 && (
                <TableEmpty
                  colSpan={10}
                  icon={statusFilter ? SearchX : undefined}
                  title="Belum ada usulan"
                  description={
                    statusFilter
                      ? `Tidak ada usulan dengan status ${statusUsulanLabel(statusFilter as never)}. Coba status lain atau reset filter.`
                      : "Buat usulan dari halaman PAK pegawai yang sudah memenuhi syarat."
                  }
                />
              )}
              {usulan.map((u) => (
                <TableRow key={u.id}>
                  <TableCell>
                    <div className="font-medium">{u.pegawai.namaLengkap}</div>
                    <div className="text-xs text-muted-foreground">{u.pegawai.nip}</div>
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {u.golonganAwal?.kode ?? "—"} → {u.golonganTujuan?.kode ?? "—"}
                  </TableCell>
                  <TableCell className="text-right font-medium">
                    {u.akSaatUsul.toFixed(3)}
                  </TableCell>
                  <TableCell>
                    <StatusBadge variant={u.statusAk ? "approved" : "pending"}>
                      {u.statusAk ? "Memenuhi" : "Belum"}
                    </StatusBadge>
                  </TableCell>
                  <TableCell>
                    <StatusBadge variant={statusDokumenVariant(u.statusDokumen)}>
                      {u.statusDokumen === "LENGKAP" ? "Lengkap" : "Belum Lengkap"}
                    </StatusBadge>
                  </TableCell>
                  <TableCell>
                    <StatusBadge variant={statusUjiKompetensiVariant(u.statusUjiKompetensi)}>
                      {u.statusUjiKompetensi === "TIDAK_PERLU"
                        ? "Tdk Perlu"
                        : u.statusUjiKompetensi === "PERLU"
                        ? "Perlu"
                        : "Lulus"}
                    </StatusBadge>
                  </TableCell>
                  <TableCell>
                    <StatusBadge variant={statusUsulanVariant(u.statusUsulan)}>
                      {statusUsulanLabel(u.statusUsulan)}
                    </StatusBadge>
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {u.periode?.nama ?? "—"}
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {fmtDate(u.createdAt)}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-3">
                      <EditUsulanDialog
                        id={u.id}
                        defaultValues={{
                          periodeId: u.periodeId,
                          golonganAwalId: u.golonganAwalId,
                          golonganTujuanId: u.golonganTujuanId,
                          akSaatUsul: u.akSaatUsul,
                          statusAk: u.statusAk,
                          statusDokumen: u.statusDokumen,
                          statusUjiKompetensi: u.statusUjiKompetensi,
                          catatanVerifikator: u.catatanVerifikator,
                        }}
                        periodeOptions={periodes}
                        golonganOptions={golongan}
                      />
                      <UbahStatusDialog id={u.id} currentStatus={u.statusUsulan} />
                      <DeleteUsulanButton id={u.id} />
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
        </Table>
      </Card>
    </div>
  );
}
