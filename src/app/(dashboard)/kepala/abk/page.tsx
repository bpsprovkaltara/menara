import { requirePageRole, resolveUnitScopeForSession } from "@/shared/lib/authz";
import { AppRole } from "@/generated/prisma/client";
import { resolveRekapSelisihUseCase } from "@/application/composition/abk";
import { unwrap } from "@/interface-adapters/http/unwrap";
import {
  EmptyState,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@bpsprovkaltara/design-system";
import { PageHeader } from "@bpsprovkaltara/design-system";
import { SectionCard } from "@/components/ui/section-card";
import { InsightBand } from "@/components/ui/insight-band";
import { LinkButton } from "@bpsprovkaltara/design-system";
import { KepalaScopeEmptyState } from "../scope-empty-state";

/** Warna badge selisih: positif = kekurangan, negatif = kelebihan. */
function selisihClass(selisih: number): string {
  if (selisih > 0) return "bg-destructive/10 text-destructive";
  if (selisih < 0) return "bg-warning/15 text-warning";
  return "bg-success/10 text-success";
}

function fmtSelisih(selisih: number): string {
  return selisih > 0 ? `+${selisih}` : String(selisih);
}

export default async function KepalaAbkPage({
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
          title="Kondisi ABK Unit Saya"
          description="Kebutuhan vs ketersediaan pegawai di unit kerja yang Anda pimpin."
        />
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
    <div className="space-y-6">
      <PageHeader
          titleClassName="font-display"
        title="Kondisi ABK Unit Saya"
        description="Kebutuhan vs ketersediaan pegawai di unit kerja yang Anda pimpin, berbasis Kepka 182/2024."
      />

      {rekap.tahunTersedia.length > 0 && (
        <nav className="flex flex-wrap items-center gap-2" aria-label="Tahun kebutuhan ABK">
          <span className="mr-1 text-sm text-muted-foreground">Tahun kebutuhan:</span>
          {rekap.tahunTersedia.map((tahun) => (
            <LinkButton size="sm"
              key={tahun}
              href={`/kepala/abk?tahun=${tahun}`}
              variant={tahun === rekap.tahunDipilih ? "default" : "outline"}
            >
              {tahun}
            </LinkButton>
          ))}
        </nav>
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
            kicker={`KONDISI ABK — TAHUN ${rekap.tahunDipilih}`}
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

          <SectionCard
            title="Selisih per Satuan Kerja"
            description={`Kondisi pegawai per ${rekap.tanggalAcuan}. Positif = kekurangan.`}
            noPadding
          >
            <div className="overflow-x-auto">
              <Table className="table-polished">
                <TableHeader>
                  <TableRow>
                    <TableHead>Satuan Kerja</TableHead>
                    <TableHead className="text-center">Kebutuhan</TableHead>
                    <TableHead className="text-center">Tersedia</TableHead>
                    <TableHead className="text-center">Selisih</TableHead>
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
                        <span
                          className={`inline-block rounded px-2 py-0.5 text-xs font-semibold ${selisihClass(
                            b.selisihRiil
                          )}`}
                        >
                          {fmtSelisih(b.selisihRiil)}
                        </span>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </SectionCard>
        </>
      )}
    </div>
  );
}
