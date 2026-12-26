import { MapPinned, Plus, Users } from "lucide-react";
import { EmptyState } from "@/presentation/components/patterns/empty-state";
import { Button } from "@/presentation/components/ui/button";
import {
  PETA_JABATAN_STATUSES,
  type PetaJabatanStatus,
} from "@/core/use-cases/abk/PetaJabatan";
import { JenisJabatan } from "@/generated/prisma/enums";
import { unwrap } from "@/interface-adapters/http/unwrap";
import { resolvePetaJabatanUseCase } from "@/application/composition/abk";
import { requirePageRole } from "@/shared/lib/authz";
import { HR_READ_ROLES } from "@/shared/lib/roles";
import {
  FormasiFormSheet,
  type FormasiFormOptions,
} from "../formasi/formasi-form-drawer";
import { PetaJabatanFilterBar } from "./peta-jabatan-filter";
import { PetaJabatanSatker } from "./peta-jabatan-view";
import { AppLinkButton } from "@/presentation/lib/ds-link";
import { PerencanaanTabs, TAB_FORMASI_PENEMPATAN } from "../tab-perencanaan";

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
  await requirePageRole(HR_READ_ROLES);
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
    }),
  );
  const adaFilter = Boolean(search || status || jenisJabatan);

  const formOptions: FormasiFormOptions = {
    satker: result.satkerOptions.map(({ id, nama }) => ({ id, nama })),
    jabatan: result.jabatanOptions,
  };

  const namaSatkerAktif = result.satkerOptions.find(
    (option) => option.id === result.satkerAktif,
  )?.nama;

  // Mode ubah (papan penempatan) hanya untuk satu satker, bukan hasil cari lintas satker.
  const satkerAktif = result.lintasSatker
    ? undefined
    : result.satker.find((s) => s.id === result.satkerAktif);
  const belumBerkursi = satkerAktif?.belumTerpetakan.length ?? 0;
  const hrefUbahPenempatan = satkerAktif
    ? `/perencanaan/penempatan?satkerId=${satkerAktif.id}&tahun=${result.tahun}`
    : null;

  return (
    <div className="space-y-4">
      <h1 className="sr-only">Formasi &amp; Penempatan</h1>
      <PerencanaanTabs
        tabs={TAB_FORMASI_PENEMPATAN}
        pathname="/perencanaan/peta-jabatan"
        label="Formasi dan penempatan"
      />
      <PetaJabatanFilterBar
        tahunTersedia={result.tahunTersedia}
        satkerOptions={result.satkerOptions.map((s) => ({ id: s.id, nama: s.nama }))}
        satkerAktif={result.satkerAktif}
        summary={
          result.lintasSatker
            ? `Hasil pencarian lintas satuan kerja · tahun ${result.tahun}`
            : namaSatkerAktif
              ? `${namaSatkerAktif} · tahun ${result.tahun}`
              : `Tahun ${result.tahun}`
        }
        actions={
          <>
            {hrefUbahPenempatan && (
              <AppLinkButton
                href={hrefUbahPenempatan}
                size="sm"
                variant="outline"
                iconLeft={<Users className="h-4 w-4" />}
              >
                {belumBerkursi > 0
                  ? `Tempatkan ${belumBerkursi} pegawai`
                  : "Ubah penempatan"}
              </AppLinkButton>
            )}
            <FormasiFormSheet
              options={formOptions}
              defaultSatkerId={result.satkerAktif ?? undefined}
              trigger={
                <Button size="sm" iconLeft={<Plus className="h-4 w-4" />}>
                  Tambah Formasi
                </Button>
              }
            />
          </>
        }
      />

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
