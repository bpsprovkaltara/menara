import { prisma } from "@/infrastructure/database/prisma/client";
import { requirePageRole, resolveUnitScopeForSession } from "@/shared/lib/authz";
import { AppRole, ModulPoin } from "@/generated/prisma/client";
import { RankingKelayakan } from "@/core/use-cases/kelayakan/RankingKelayakan";
import { resolveListRekomendasiKepalaUseCase } from "@/application/composition/rekomendasi";
import { unwrap } from "@/interface-adapters/http/unwrap";
import {
  EmptyState,
  StatusBadge,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@bpsprovkaltara/design-system";
import { PageHeader } from "@bpsprovkaltara/design-system";
import { SectionCard } from "@/components/ui/section-card";
import { TableEmpty } from "@bpsprovkaltara/design-system";
import { LinkButton } from "@bpsprovkaltara/design-system";
import { KepalaScopeEmptyState } from "../scope-empty-state";
import { RekomendasiButton } from "./rekomendasi-button";

type Modul = "mutasi" | "tugas-belajar";

export default async function KepalaKandidatPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const session = await requirePageRole([AppRole.KEPALA]);
  const unitKerjaIds = await resolveUnitScopeForSession(session);
  const sp = await searchParams;

  if (unitKerjaIds === null) return null;

  if (unitKerjaIds.length === 0) {
    return (
      <div className="space-y-6">
        <PageHeader
          titleClassName="font-display"
          title="Kandidat Mutasi & Tugas Belajar"
          description="Peringkat kelayakan pegawai di unit kerja yang Anda pimpin."
        />
        <KepalaScopeEmptyState />
      </div>
    );
  }

  const [pm, ptb] = await Promise.all([
    prisma.penilaianMutasi.findMany({
      where: { pegawai: { unitKerjaId: { in: unitKerjaIds } } },
      distinct: ["periode"],
      select: { periode: true },
    }),
    prisma.penilaianTugasBelajar.findMany({
      where: { pegawai: { unitKerjaId: { in: unitKerjaIds } } },
      distinct: ["periode"],
      select: { periode: true },
    }),
  ]);
  const periodes = [...new Set([...pm, ...ptb].map((x) => x.periode))].sort(
    (a, b) => b.localeCompare(a)
  );

  if (periodes.length === 0) {
    return (
      <div className="space-y-6">
        <PageHeader
          titleClassName="font-display"
          title="Kandidat Mutasi & Tugas Belajar"
          description="Peringkat kelayakan pegawai di unit kerja yang Anda pimpin."
        />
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
    await new RankingKelayakan(prisma).execute(modulPoin, periode, unitKerjaIds)
  );
  const rekomendasi = unwrap(
    await resolveListRekomendasiKepalaUseCase().execute({
      periode,
      modul: modulPoin,
      unitKerjaIds,
    })
  );
  const direkomendasikanIds = new Set(rekomendasi.map((r) => r.pegawaiId));

  return (
    <div className="space-y-6">
      <PageHeader
          titleClassName="font-display"
        title="Kandidat Mutasi & Tugas Belajar"
        description="Peringkat kelayakan pegawai di unit kerja yang Anda pimpin — beri rekomendasi untuk tim SDM."
      />

      <nav className="flex flex-wrap items-center gap-2" aria-label="Modul">
        <LinkButton size="sm"
          href={`/kepala/kandidat?modul=mutasi&periode=${periode}`}
          variant={modul === "mutasi" ? "default" : "outline"}
        >
          Mutasi
        </LinkButton>
        <LinkButton size="sm"
          href={`/kepala/kandidat?modul=tugas-belajar&periode=${periode}`}
          variant={modul === "tugas-belajar" ? "default" : "outline"}
        >
          Tugas Belajar
        </LinkButton>
      </nav>

      <nav className="flex flex-wrap items-center gap-2" aria-label="Periode">
        {periodes.map((p) => (
          <LinkButton size="sm"
            key={p}
            href={`/kepala/kandidat?modul=${modul}&periode=${p}`}
            variant={p === periode ? "default" : "outline"}
          >
            {p}
          </LinkButton>
        ))}
      </nav>

      <SectionCard
        title={
          modul === "mutasi"
            ? `Peringkat Kelayakan Mutasi — ${periode}`
            : `Peringkat Kelayakan Tugas Belajar — ${periode}`
        }
        noPadding
      >
        <div className="overflow-x-auto">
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
                    <RekomendasiButton
                      pegawaiId={b.pegawaiId}
                      periode={periode}
                      modul={modulPoin}
                      sudahDirekomendasikan={direkomendasikanIds.has(b.pegawaiId)}
                    />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </SectionCard>
    </div>
  );
}
