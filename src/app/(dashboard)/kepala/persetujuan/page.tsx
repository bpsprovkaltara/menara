import { prisma } from "@/infrastructure/database/prisma/client";
import { requirePageRole, resolveUnitScopeForSession } from "@/shared/lib/authz";
import { AppRole } from "@/generated/prisma/client";
import { resolveListUsulanUseCase } from "@/application/composition/usulan-kp";
import { validateGateSiapUsul } from "@/shared/lib/usulan-gate";
import { unwrap } from "@/interface-adapters/http/unwrap";
import {
  StatusBadge,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@bpsprovkaltara/design-system";
import { PageHeader } from "@/components/ui/page-header";
import { SectionCard } from "@/components/ui/section-card";
import { TableEmpty } from "@/components/ui/table-empty";
import { KepalaScopeEmptyState } from "../scope-empty-state";
import { SetujuiButton, TolakButton } from "./persetujuan-actions";
import {
  statusDokumenVariant,
  statusUjiKompetensiVariant,
} from "@/app/(dashboard)/kenaikan-pangkat/usulan/status-variants";

export default async function KepalaPersetujuanPage() {
  const session = await requirePageRole([AppRole.KEPALA]);
  const unitKerjaIds = await resolveUnitScopeForSession(session);

  if (unitKerjaIds === null) {
    // Guard tak seharusnya tercapai (requirePageRole membatasi ke KEPALA),
    // tapi jaga-jaga bila resolveUnitScopeForSession berubah di masa depan.
    return null;
  }

  if (unitKerjaIds.length === 0) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Persetujuan Usulan"
          description="Usulan kenaikan pangkat yang menunggu keputusan Anda."
        />
        <KepalaScopeEmptyState />
      </div>
    );
  }

  const usulan = unwrap(
    await resolveListUsulanUseCase().execute({
      statusUsulan: "SIAP_VERIFIKASI",
      unitKerjaIds,
    })
  ).map((u) => u.toJSON());

  const hasPenetapanPakRows = await prisma.penetapanPak.findMany({
    where: { pegawaiId: { in: usulan.map((u) => u.pegawaiId) } },
    select: { pegawaiId: true },
    distinct: ["pegawaiId"],
  });
  const hasPenetapanPakSet = new Set(hasPenetapanPakRows.map((r) => r.pegawaiId));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Persetujuan Usulan"
        description={`${usulan.length} usulan menunggu keputusan Anda.`}
      />

      <SectionCard noPadding>
        <div className="overflow-x-auto">
          <Table className="table-polished">
            <TableHeader>
              <TableRow>
                <TableHead>Pegawai</TableHead>
                <TableHead>Gol. Awal → Tujuan</TableHead>
                <TableHead>AK</TableHead>
                <TableHead>Kesiapan</TableHead>
                <TableHead className="text-right">Aksi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {usulan.length === 0 && (
                <TableEmpty
                  colSpan={5}
                  title="Tidak ada usulan menunggu"
                  description="Semua usulan di unit kerja Anda sudah diputuskan."
                />
              )}
              {usulan.map((u) => {
                const blocker = validateGateSiapUsul(
                  {
                    statusAk: u.statusAk,
                    golonganAwalId: u.golonganAwalId,
                    golonganTujuanId: u.golonganTujuanId,
                    statusDokumen: u.statusDokumen,
                    statusUjiKompetensi: u.statusUjiKompetensi,
                    periodeId: u.periodeId,
                  },
                  hasPenetapanPakSet.has(u.pegawaiId)
                );
                return (
                  <TableRow key={u.id}>
                    <TableCell>
                      <div className="font-medium">{u.pegawaiNama}</div>
                      <div className="text-xs text-muted-foreground">{u.pegawaiNip}</div>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {u.golonganAwalKode ?? "—"} → {u.golonganTujuanKode ?? "—"}
                    </TableCell>
                    <TableCell>
                      <div className="font-medium">{u.akSaatUsul.toFixed(3)}</div>
                      <div className="mt-0.5 flex flex-wrap gap-1">
                        <StatusBadge variant={statusDokumenVariant(u.statusDokumen)}>
                          {u.statusDokumen === "LENGKAP" ? "Dok. Lengkap" : "Dok. Belum Lengkap"}
                        </StatusBadge>
                        <StatusBadge variant={statusUjiKompetensiVariant(u.statusUjiKompetensi)}>
                          {u.statusUjiKompetensi === "PERLU" ? "Uji Kompetensi Perlu" : "Uji Kompetensi OK"}
                        </StatusBadge>
                      </div>
                    </TableCell>
                    <TableCell className="max-w-xs">
                      {blocker ? (
                        <StatusBadge variant="pending" className="whitespace-normal text-left">
                          {blocker}
                        </StatusBadge>
                      ) : (
                        <StatusBadge variant="approved">Siap disetujui</StatusBadge>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-2">
                        <SetujuiButton id={u.id} />
                        <TolakButton id={u.id} />
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      </SectionCard>
    </div>
  );
}
