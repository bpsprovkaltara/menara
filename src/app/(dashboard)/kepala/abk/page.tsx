import { requireScopedPage, scopeKepalaKosong } from "@/shared/lib/authz";
import { AppRole } from "@/generated/prisma/enums";
import { resolveRekapSelisihUseCase } from "@/application/composition/abk";
import { unwrap } from "@/interface-adapters/http/unwrap";
import { EmptyState } from "@/presentation/components/patterns/empty-state";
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
import { InsightBand } from "@/presentation/components/app/insight-band";
import { SelisihBadge } from "@/presentation/components/app/selisih-badge";
import { KepalaScopeEmptyState } from "../scope-empty-state";
import { AppLinkButton, renderNavLink } from "@/presentation/lib/ds-link";

export default async function KepalaAbkPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { scope: unitKerjaIds } = await requireScopedPage([AppRole.KEPALA]);
  const sp = await searchParams;

  // `[]` = KEPALA tanpa unit — empty-state eksplisit, bukan layar kosong.
  if (scopeKepalaKosong(unitKerjaIds)) {
    return (
      <div className="space-y-4">
        <h1 className="sr-only">Kondisi Formasi Unit Saya</h1>
        <KepalaScopeEmptyState />
      </div>
    );
  }

  const tahunParam = Array.isArray(sp.tahun) ? sp.tahun[0] : sp.tahun;
  const requestedYear =
    tahunParam && /^\d{4}$/.test(tahunParam) ? Number(tahunParam) : undefined;

  const rekap = unwrap(
    await resolveRekapSelisihUseCase().execute({
      tahun: requestedYear,
      satkerIds: unitKerjaIds,
    })
  );

  return (
    <div className="space-y-4">
      <h1 className="sr-only">Kondisi Formasi Unit Saya</h1>
      {rekap.tahunTersedia.length > 0 && (
        <ListToolbar
          rapat
          chips={
            <FilterChips
              renderLink={renderNavLink}
              label="Tahun kebutuhan"
              showLabel
              className="flex-nowrap"
              items={rekap.tahunTersedia.map((tahun) => ({
                href: `/kepala/abk?tahun=${tahun}`,
                label: String(tahun),
                active: tahun === rekap.tahunDipilih,
              }))}
            />
          }
          summary={`Kebutuhan vs ketersediaan pegawai di unit yang Anda pimpin, berbasis Kepka 182/2024`}
          actions={
            // Menu Kondisi Formasi untuk KEPALA: daftar belum ditempatkan
            // (baca saja) dicapai dari sini, bukan item sidebar sendiri.
            <AppLinkButton size="sm" variant="outline" href="/perencanaan/antrean">
              Lihat pegawai belum ditempatkan
            </AppLinkButton>
          }
        />
      )}
      {rekap.baris.length === 0 ? (
        <SectionCard>
          <EmptyState
            illustration="empty"
            title="Belum ada data ABK"
            description="Belum ada angka kebutuhan tahunan untuk unit kerja yang Anda pimpin."
            compact
          />
        </SectionCard>
      ) : (
        <>
          <InsightBand
            kicker={`Kondisi formasi · ${rekap.tahunDipilih}`}
            value={
              rekap.total.kekuranganBruto > 0
                ? rekap.total.kekuranganBruto
                : rekap.total.kelebihanBruto
            }
            valueSuffix="pegawai"
            headline={
              rekap.total.kekuranganBruto > 0
                ? `Kekurangan total ${rekap.total.kekuranganBruto} pegawai di unit kerja Anda.`
                : rekap.total.kelebihanBruto > 0
                  ? `Kelebihan total ${rekap.total.kelebihanBruto} pegawai di unit kerja Anda.`
                  : "Kebutuhan dan ketersediaan pegawai seimbang."
            }
            chips={[
              { label: "Kebutuhan", value: rekap.total.kebutuhan },
              { label: "Pegawai Tersedia", value: rekap.total.pegawaiTersedia },
              { label: "Terpetakan", value: rekap.total.terpetakanFormasi },
            ]}
          />

          <DataTableCard
            title="Selisih per Satuan Kerja"
            description={`Kondisi pegawai per ${rekap.tanggalAcuan}. Positif = kekurangan.`}
          >
            <Table className="table-polished">
              <TableHeader>
                <TableRow>
                  <TableHead>Satuan Kerja</TableHead>
                  <TableHead className="text-center">Kebutuhan</TableHead>
                  <TableHead className="text-center">Tersedia</TableHead>
                  <TableHead className="text-center">Selisih</TableHead>
                  <TableHead className="text-center">Belum terpetakan</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rekap.baris.map((b) => (
                  <TableRow key={b.satkerId}>
                    <TableCell>
                      <div className="font-medium text-foreground">{b.satkerNama}</div>
                      {b.satkerKode && (
                        <div className="text-xs text-muted-foreground">{b.satkerKode}</div>
                      )}
                    </TableCell>
                    <TableCell className="text-center text-muted-foreground">
                      {b.kebutuhan}
                    </TableCell>
                    <TableCell className="text-center text-muted-foreground">
                      {b.pegawaiTersedia}
                    </TableCell>
                    <TableCell className="text-center">
                      <SelisihBadge selisih={b.selisihRiil} />
                    </TableCell>
                    <TableCell className="text-center text-muted-foreground">
                      {b.belumTerpetakan}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </DataTableCard>
        </>
      )}
    </div>
  );
}
