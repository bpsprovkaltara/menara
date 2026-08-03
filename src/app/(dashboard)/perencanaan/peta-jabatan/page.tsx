import {
  ArrowRight,
  MapPinned,
  Users,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  GraduationCap,
} from "lucide-react";
import { NavLinkButton } from "@/components/ui/nav-link-button";
import { EmptyState } from "@bpsprovkaltara/design-system";
import { BackLink } from "@/components/ui/back-link";
import { PageHeader } from "@bpsprovkaltara/design-system";
import { StatCard } from "@/components/ui/stat-card";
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
    {
      label: "Pegawai Aktif",
      value: result.ringkasan.pegawaiAktif,
      icon: <Users />,
      accent: "brand" as const,
    },
    {
      label: "Terpetakan",
      value: result.ringkasan.terpetakan,
      icon: <CheckCircle2 />,
      accent: "success" as const,
    },
    {
      label: "Belum Terpetakan",
      value: result.ringkasan.belumTerpetakan,
      icon: <AlertCircle />,
      accent: "info" as const,
    },
    {
      label: "Konflik",
      value: result.ringkasan.konflik,
      icon: <AlertTriangle />,
      accent: "warning" as const,
    },
    {
      label: "Tugas Belajar",
      value: result.ringkasan.tugasBelajar,
      icon: <GraduationCap />,
      accent: "accent" as const,
    },
    {
      label: "Status Tidak Lengkap",
      value: result.ringkasan.statusTidakLengkap,
      icon: <AlertCircle />,
      accent: "warning" as const,
    },
  ];

  const namaSatkerAktif = result.satkerOptions.find(
    (option) => option.id === result.satkerAktif
  )?.nama;

  return (
    <div className="space-y-6">
      <div>
        <BackLink href="/perencanaan" label="Perencanaan" />
      </div>
      <PageHeader
        titleClassName="font-display"
        title="Peta Jabatan"
        description={
          namaSatkerAktif
            ? `${namaSatkerAktif} — tahun ${result.tahun}.`
            : `Sebaran formasi dan pegawai per satuan kerja untuk tahun ${result.tahun}.`
        }
        action={
          <NavLinkButton
            href="/perencanaan/formasi"
            iconRight={<ArrowRight className="h-4 w-4" />}
          >
            Daftar Formasi
          </NavLinkButton>
        }
      />

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        {metrics.map((metric) => (
          <StatCard
            key={metric.label}
            title={metric.label}
            value={metric.value}
            icon={metric.icon}
            accent={metric.accent}
          />
        ))}
      </div>

      <PetaJabatanFilterBar tahunTersedia={result.tahunTersedia} />

      <PetaJabatanSatkerRail
        options={result.satkerOptions}
        satkerAktif={result.satkerAktif}
        params={params}
      />

      {result.satker.length === 0 ? (
        <div className="rounded-lg border border-border-subtle bg-card py-10">
          <EmptyState
            illustration="search"
            title="Peta jabatan tidak ditemukan"
            description="Ubah kata pencarian atau reset filter untuk melihat data lainnya."
            compact
          />
        </div>
      ) : (
        <PetaJabatanSatker satker={result.satker[0]} />
      )}

      <div className="flex items-center gap-2 border-t pt-4 text-xs text-muted-foreground">
        <MapPinned className="h-4 w-4" aria-hidden />
        Satker pegawai pada modul Pegawai digunakan sebagai acuan pemetaan.
      </div>
    </div>
  );
}
