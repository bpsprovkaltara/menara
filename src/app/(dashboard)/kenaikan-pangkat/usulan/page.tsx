import { prisma } from "@/infrastructure/database/prisma/client";
import { requirePageRole } from "@/shared/lib/authz";
import { AdminRole } from "@/generated/prisma/client";
import {
  Card,
  CardHeader,
  CardTitle,
  PageHeader,
  StatusBadge,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@bpsprovkaltara/design-system";
import { LinkButton } from "@/components/ui/link-button";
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

const STATUS_FILTER_OPTIONS = [
  { value: "", label: "Semua Status" },
  { value: "DRAFT", label: "Draft" },
  { value: "SIAP_VERIFIKASI", label: "Siap Verifikasi" },
  { value: "SIAP_USUL", label: "Siap Usul" },
  { value: "DIUSULKAN", label: "Diusulkan" },
  { value: "DITOLAK", label: "Ditolak" },
];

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
        description="Kelola workflow usulan kenaikan pangkat pegawai dari draft hingga diusulkan."
        action={
          <div className="flex items-center gap-2">
            <LinkButton variant="outline" href="/kenaikan-pangkat">
              ← Kenaikan Pangkat
            </LinkButton>
          </div>
        }
      />

      {/* Status filter tabs */}
      <div className="flex flex-wrap gap-2">
        {STATUS_FILTER_OPTIONS.map((opt) => (
          <LinkButton
            key={opt.value}
            variant={statusFilter === (opt.value || undefined) ? "default" : "outline"}
            href={opt.value ? `/kenaikan-pangkat/usulan?status=${opt.value}` : "/kenaikan-pangkat/usulan"}
            size="sm"
          >
            {opt.label}
          </LinkButton>
        ))}
      </div>

      <Card className="overflow-x-auto rounded-2xl border-border-subtle p-0 shadow-elevation-1">
        <CardHeader>
          <CardTitle className="text-sm">
            Daftar Usulan ({usulan.length})
          </CardTitle>
        </CardHeader>

        {usulan.length === 0 ? (
          <div className="p-8 text-center text-muted-foreground">
            Belum ada usulan{statusFilter ? ` dengan status ${statusFilter}` : ""}.
          </div>
        ) : (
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
        )}
      </Card>
    </div>
  );
}
