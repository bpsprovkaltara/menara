import { MapPinned, Plus } from "lucide-react";
import { EmptyState, Button, PageHeader } from "@bpsprovkaltara/design-system";
import {
  PETA_JABATAN_STATUSES,
  type PetaJabatanStatus,
} from "@/core/use-cases/abk/PetaJabatan";
import { AppRole, JenisJabatan } from "@/generated/prisma/client";
import { unwrap } from "@/interface-adapters/http/unwrap";
import { resolvePetaJabatanUseCase } from "@/application/composition/abk";
import { requirePageRole } from "@/shared/lib/authz";
import {
  FormasiFormDrawer,
  type FormasiFormOptions,
} from "../formasi/formasi-form-drawer";
import { PetaJabatanFilterBar } from "./peta-jabatan-filter";
import { PetaJabatanSatker } from "./peta-jabatan-view";
import { SatkerFilterChipsNav } from "@/components/ui/satker-filter-chips";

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

function pickJenisJabatan(value: string | undefined): JenisJabatan | undefined {
  return value && Object.values(JenisJabatan).includes(value as JenisJabatan)
    ? (value as JenisJabatan)
    : undefined;
}

export default async function PetaJabatanPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  await requirePageRole([AppRole.SUPER_ADMIN, AppRole.ADMIN]);
  const params = await searchParams;
  const search = pickString(params.search);
  const status = pickStatus(pickString(params.status));
  const jenisJabatan = pickJenisJabatan(pickString(params.jenisJabatan));
  const result = unwrap(
    await resolvePetaJabatanUseCase().execute({
      tahun: pickYear(pickString(params.tahun)),
      satkerId: pickString(params.satkerId),
      search,
      status,
      jenisJabatan,
    })
  );
  const adaFilter = Boolean(search || status || jenisJabatan);

  const formOptions: FormasiFormOptions = {
    satker: result.satkerOptions.map(({ id, nama }) => ({ id, nama })),
    jenjang: result.jenjangOptions,
  };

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
          title="Peta Jabatan"
          description={
            result.lintasSatker
              ? `Hasil pencarian mencakup seluruh satuan kerja — tahun ${result.tahun}. Pilih satker pada daftar di bawah untuk kembali ke satu satker.`
              : namaSatkerAktif
                ? `${namaSatkerAktif} — kelola formasi dan pemetaan pengisinya untuk tahun ${result.tahun}.`
                : `Kelola formasi dan pemetaan slot–pengisi per satuan kerja untuk tahun ${result.tahun}.`
          }
          action={
            <FormasiFormDrawer
              options={formOptions}
              defaultSatkerId={result.satkerAktif ?? undefined}
              trigger={
                <Button size="sm" iconLeft={<Plus className="h-4 w-4" />}>
                  Tambah Formasi
                </Button>
              }
            />
          }
        />

        <SatkerFilterChipsNav
          label="Satuan Kerja"
          basePath="/perencanaan/peta-jabatan"
          items={result.satkerOptions.map((s) => ({ id: s.id, nama: s.nama }))}
          selectedId={result.satkerAktif}
        />

        <PetaJabatanFilterBar tahunTersedia={result.tahunTersedia} />
      </div>

      <dl className="flex flex-wrap gap-x-6 gap-y-2 rounded-xl border border-border-subtle bg-card px-5 py-4 shadow-elevation-1">
        {metrics.map((metric) => (
          <div key={metric.label}>
            <dt className="text-xs text-content-tertiary">{metric.label}</dt>
            <dd className="text-sm font-semibold tabular-nums text-content-primary">
              {metric.value}
            </dd>
          </div>
        ))}
      </dl>

      {result.satker.length === 0 ? (
        <EmptyState
          illustration="search"
          title="Peta jabatan tidak ditemukan"
          description="Ubah kata pencarian atau reset filter untuk melihat data lainnya."
          compact
        />
      ) : (
        <div className="space-y-4">
          {result.satker.map((satker) => (
            <PetaJabatanSatker
              key={satker.id}
              satker={satker}
              tahun={result.tahun}
              adaFilter={adaFilter}
              tampilkanJudul={result.satker.length > 1}
              options={formOptions}
            />
          ))}
        </div>
      )}

      <div className="flex items-center gap-2 border-t pt-4 text-xs text-muted-foreground">
        <MapPinned className="h-4 w-4" aria-hidden />
        Satker pegawai pada modul Pegawai digunakan sebagai acuan pemetaan.
      </div>
    </div>
  );
}
