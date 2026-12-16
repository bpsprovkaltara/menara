import { requireScopedPage, scopeKepalaKosong } from "@/shared/lib/authz";
import { AppRole, ModulPoin } from "@/generated/prisma/enums";
import { resolveRankingKelayakanUseCase, resolveListPeriodePenilaianUseCase } from "@/application/composition/kelayakan";
import { resolveListRekomendasiKepalaUseCase } from "@/application/composition/rekomendasi";
import { resolveOpsiSatkerUseCase } from "@/application/composition/pegawai";
import type { StatusRekomendasi } from "@/core/services/status-rekomendasi";
import { unwrap } from "@/interface-adapters/http/unwrap";
import { EmptyState } from "@/presentation/components/patterns/empty-state";
import { StatusBadge } from "@/presentation/components/ui/status-badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/presentation/components/ui/table";
import { ListToolbar } from "@/presentation/components/patterns/list-toolbar";
import { SectionCard } from "@/presentation/components/patterns/section-card";
import {
  DataTableCard,
} from "@/presentation/components/patterns/data-table-card";
import { FilterChips } from "@/presentation/components/patterns/filter-chips";
import { TableEmpty } from "@/presentation/components/ui/table-empty";
import { KepalaScopeEmptyState } from "../scope-empty-state";
import { RekomendasiButton } from "./rekomendasi-button";
import { renderNavLink } from "@/presentation/lib/ds-link";

type Modul = "mutasi" | "tugas-belajar";

/** Badge status jalur kepala untuk satu kandidat — lihat `StatusRekomendasi`. */
function StatusJalurBadge({
  status,
  namaUnitById,
}: {
  status: StatusRekomendasi | undefined;
  namaUnitById: Map<string, string>;
}) {
  if (!status || status.status === "TIDAK_ADA") return null;
  if (status.status === "BERLAKU") {
    return <StatusBadge variant="approved">Berlaku</StatusBadge>;
  }
  // Berisi nama UNIT, bukan nama orang: yang ditunggu adalah kursi kepalanya.
  const namaUnitMenunggu = status.menunggu
    .map((m) => namaUnitById.get(m.unitId) ?? m.unitId)
    .join(", ");
  return <StatusBadge variant="outline">Menunggu kepala {namaUnitMenunggu}</StatusBadge>;
}

export default async function KepalaKandidatPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { session, scope: unitKerjaIds } = await requireScopedPage([
    AppRole.KEPALA,
  ]);
  const sp = await searchParams;

  // `[]` = KEPALA tanpa unit — empty-state eksplisit, bukan layar kosong.
  if (scopeKepalaKosong(unitKerjaIds)) {
    return (
      <div className="space-y-4">
        <h1 className="sr-only">Kandidat Mutasi &amp; Tugas Belajar</h1>
        <KepalaScopeEmptyState />
      </div>
    );
  }

  const periodes = unwrap(await resolveListPeriodePenilaianUseCase().execute(unitKerjaIds));

  if (periodes.length === 0) {
    return (
      <div className="space-y-4">
        <h1 className="sr-only">Kandidat Mutasi &amp; Tugas Belajar</h1>
        <SectionCard>
          <EmptyState
            illustration="empty"
            title="Belum ada penilaian kelayakan"
            description="Belum ada skor mutasi/tugas belajar untuk pegawai di unit kerja Anda."
            compact
          />
        </SectionCard>
      </div>
    );
  }

  const periode =
    typeof sp.periode === "string" && periodes.includes(sp.periode)
      ? sp.periode
      : periodes[0];
  const modul: Modul =
    typeof sp.modul === "string" && sp.modul === "tugas-belajar"
      ? "tugas-belajar"
      : "mutasi";
  const modulPoin = modul === "mutasi" ? ModulPoin.MUTASI : ModulPoin.TBIB;

  const rank = unwrap(
    await resolveRankingKelayakanUseCase().execute(modulPoin, periode, unitKerjaIds)
  );
  const rekomendasi = unwrap(
    await resolveListRekomendasiKepalaUseCase().execute({
      periode,
      modul: modulPoin,
      unitKerjaIds,
    })
  );
  const statusById = new Map(rekomendasi.map((r) => [r.pegawaiId, r.status]));
  const sayaSudahMemberi = new Set(
    rekomendasi
      .filter((r) => r.pemberi.some((p) => p.pengusulId === session.user.pegawaiId))
      .map((r) => r.pegawaiId)
  );

  const menungguUnitIds = [
    ...new Set(
      rekomendasi.flatMap((r) =>
        r.status.status === "MENUNGGU" ? r.status.menunggu.map((m) => m.unitId) : []
      )
    ),
  ];
  const namaUnitById = new Map(
    menungguUnitIds.length > 0
      ? unwrap(await resolveOpsiSatkerUseCase().execute(menungguUnitIds)).satker.map(
          (s) => [s.id, s.nama] as const
        )
      : []
  );

  return (
    <div className="space-y-4">
      <h1 className="sr-only">Kandidat Mutasi &amp; Tugas Belajar</h1>
      <ListToolbar
        chips={
          <div className="space-y-2">
            <FilterChips
              renderLink={renderNavLink}
              label="Modul"
              showLabel
              className="flex-nowrap"
              items={[
                { value: "mutasi", label: "Mutasi" },
                { value: "tugas-belajar", label: "Tugas Belajar" },
              ].map((opt) => ({
                href: `/kepala/kandidat?modul=${opt.value}&periode=${periode}`,
                label: opt.label,
                active: modul === opt.value,
              }))}
            />
            <FilterChips
              renderLink={renderNavLink}
              label="Periode"
              showLabel
              className="flex-nowrap"
              items={periodes.map((p) => ({
                href: `/kepala/kandidat?modul=${modul}&periode=${p}`,
                label: p,
                active: p === periode,
              }))}
            />
          </div>
        }
        summary={`${rank.baris.length} kandidat · beri rekomendasi untuk tim SDM`}
      />

      <DataTableCard
        title={
          modul === "mutasi"
            ? `Peringkat Kelayakan Mutasi — ${periode}`
            : `Peringkat Kelayakan Tugas Belajar — ${periode}`
        }
      >
        <Table className="table-polished">
          <TableHeader>
            <TableRow>
              <TableHead className="w-12">#</TableHead>
              <TableHead>Pegawai</TableHead>
              <TableHead>Keterangan</TableHead>
              <TableHead className="text-right">Total Poin</TableHead>
              <TableHead className="text-right">Aksi</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rank.baris.length === 0 && (
              <TableEmpty
                colSpan={5}
                title="Belum ada penilaian untuk periode ini"
                description="Belum ada skor kelayakan untuk pegawai di unit kerja Anda pada periode ini."
              />
            )}
            {rank.baris.map((b) => (
              <TableRow key={b.pegawaiId}>
                <TableCell className="font-medium text-muted-foreground">
                  {b.rank}
                </TableCell>
                <TableCell>
                  <div className="font-medium">{b.namaLengkap}</div>
                  <div className="text-xs text-muted-foreground">{b.jabatan}</div>
                </TableCell>
                <TableCell className="text-muted-foreground">
                  {b.keterangan ?? "-"}
                </TableCell>
                <TableCell className="text-right">
                  <StatusBadge variant="secondary">{b.totalPoin}</StatusBadge>
                </TableCell>
                <TableCell className="text-right">
                  <div className="flex flex-col items-end gap-1">
                    <StatusJalurBadge
                      status={statusById.get(b.pegawaiId)}
                      namaUnitById={namaUnitById}
                    />
                    <RekomendasiButton
                      pegawaiId={b.pegawaiId}
                      periode={periode}
                      modul={modulPoin}
                      sudahDirekomendasikan={sayaSudahMemberi.has(b.pegawaiId)}
                    />
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </DataTableCard>
    </div>
  );
}
