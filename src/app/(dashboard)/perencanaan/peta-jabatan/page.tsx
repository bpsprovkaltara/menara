import { MapPinned } from "lucide-react";
import { EmptyState } from "@bpsprovkaltara/design-system";
import { PageHeader } from "@bpsprovkaltara/design-system";
import { SectionCard } from "@/components/ui/section-card";
import {
  PETA_JABATAN_STATUSES,
  type PetaJabatanStatus,
} from "@/core/use-cases/abk/PetaJabatan";
import { AppRole } from "@/generated/prisma/client";
import { unwrap } from "@/interface-adapters/http/unwrap";
import { resolvePetaJabatanUseCase } from "@/application/composition/abk";
import { requirePageRole } from "@/shared/lib/authz";
import { PetaJabatanFilterBar } from "./peta-jabatan-filter";
import { PetaJabatanSatkerRail } from "./peta-jabatan-satker-rail";
import { PetaJabatanSatker } from "./peta-jabatan-view";

function pickString(value: string | string[] | undefined): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function pickYear(value: string | undefined): number | undefined {
  const year = Number(value);
  return Number.isInteger(year) && year >= 2000 && year <= 2200
    ? year
    : undefined;
}

function pickStatus(value: string | undefined): PetaJabatanStatus | undefined {
  return PETA_JABATAN_STATUSES.includes(value as PetaJabatanStatus)
    ? (value as PetaJabatanStatus)
    : undefined;
}

export default async function PetaJabatanPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  await requirePageRole([AppRole.SUPER_ADMIN, AppRole.ADMIN]);
  const params = await searchParams;
  const result = unwrap(
    await resolvePetaJabatanUseCase().execute({
      tahun: pickYear(pickString(params.tahun)),
      satkerId: pickString(params.satkerId),
      search: pickString(params.search),
      status: pickStatus(pickString(params.status)),
    })
  );

  const metrics = [
    { label: "Pegawai aktif", value: result.ringkasan.pegawaiAktif },
    { label: "Terpetakan", value: result.ringkasan.terpetakan },
    { label: "Belum terpetakan", value: result.ringkasan.belumTerpetakan },
    { label: "Konflik", value: result.ringkasan.konflik },
    { label: "Tugas belajar", value: result.ringkasan.tugasBelajar },
    { label: "Status tidak lengkap", value: result.ringkasan.statusTidakLengkap },
  ];

  const namaSatkerAktif = result.satkerOptions.find(
    (option) => option.id === result.satkerAktif
  )?.nama;

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <PageHeader
          titleClassName="font-display"
          title="Peta Jabatan"
          description={
            namaSatkerAktif
              ? `${namaSatkerAktif} — tahun ${result.tahun}.`
              : `Sebaran formasi dan pegawai per satuan kerja untuk tahun ${result.tahun}.`
          }
        />

        <PetaJabatanFilterBar tahunTersedia={result.tahunTersedia} />

        <PetaJabatanSatkerRail
          options={result.satkerOptions}
          satkerAktif={result.satkerAktif}
          params={params}
        />
      </div>

      <SectionCard
        headerExtra={
          <dl className="flex flex-wrap gap-x-6 gap-y-1">
            {metrics.map((metric) => (
              <div key={metric.label}>
                <dt className="text-xs text-content-tertiary">{metric.label}</dt>
                <dd className="text-sm font-semibold tabular-nums text-content-primary">
                  {metric.value}
                </dd>
              </div>
            ))}
          </dl>
        }
      >
        {result.satker.length === 0 ? (
          <EmptyState
            illustration="search"
            title="Peta jabatan tidak ditemukan"
            description="Ubah kata pencarian atau reset filter untuk melihat data lainnya."
            compact
          />
        ) : (
          <PetaJabatanSatker satker={result.satker[0]} />
        )}
      </SectionCard>

      <div className="flex items-center gap-2 border-t pt-4 text-xs text-muted-foreground">
        <MapPinned className="h-4 w-4" aria-hidden />
        Satker pegawai pada modul Pegawai digunakan sebagai acuan pemetaan.
      </div>
    </div>
  );
}
