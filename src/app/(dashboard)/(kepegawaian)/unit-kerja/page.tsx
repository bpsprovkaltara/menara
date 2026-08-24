import { Building2, Briefcase, Users, AlertCircle } from "lucide-react";
import { EmptyState, PageHeader } from "@bpsprovkaltara/design-system";
import { StatCard } from "@/components/ui/stat-card";
import { AppRole } from "@/generated/prisma/client";
import { unwrap } from "@/interface-adapters/http/unwrap";
import { resolvePohonUnitKerjaUseCase } from "@/application/composition/unit-kerja";
import { requirePageRole } from "@/shared/lib/authz";
import { PohonUnitKerjaView } from "./pohon-unit-kerja-view";

/**
 * Bagan pohon organisasi unit kerja sebagai pintu masuk profil per unit.
 *
 * Penetapan kepala satker TIDAK ada di sini — panel detail hanya menampilkan
 * keadaan. Penetapan dilakukan dari Peta Jabatan, tempat terlihat jabatan apa
 * yang sedang diisi siapa, dan divalidasi terhadap penugasan yang nyata.
 *
 * Tanpa paginasi dan pencarian: unit kerja berjumlah segelintir (satu baris
 * per satker) sehingga kontrol itu hanya akan menambah beban tanpa menolong.
 */

function pickString(value: string | string[] | undefined): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function pickYear(value: string | undefined): number | undefined {
  const year = Number(value);
  return Number.isInteger(year) && year >= 2000 && year <= 2200
    ? year
    : undefined;
}

export default async function UnitKerjaPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  await requirePageRole([AppRole.SUPER_ADMIN, AppRole.ADMIN]);
  const params = await searchParams;
  const hasil = unwrap(
    await resolvePohonUnitKerjaUseCase().execute({
      tahun: pickYear(pickString(params.tahun)),
    })
  );

  const metrics = [
    {
      label: "Satker",
      value: hasil.ringkasan.totalSatker,
      icon: <Building2 />,
      accent: "brand" as const,
    },
    {
      label: "Formasi Terisi",
      value: hasil.ringkasan.totalFormasi,
      icon: <Briefcase />,
      accent: "info" as const,
    },
    {
      label: "Pegawai Terpetakan",
      value: hasil.ringkasan.totalPegawai,
      icon: <Users />,
      accent: "success" as const,
    },
    {
      label: "Luar Formasi",
      value: hasil.ringkasan.totalLuarFormasi,
      icon: <AlertCircle />,
      accent: "warning" as const,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        titleClassName="font-display"
        title="Unit Kerja"
        description={`${hasil.ringkasan.totalSatker} satker · ${hasil.ringkasan.totalFormasi} formasi terisi · ${hasil.ringkasan.totalPegawai} pegawai — tahun ${hasil.tahun}`}
      />

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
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

      {hasil.pohon.length === 0 ? (
        <div className="rounded-lg border border-border-subtle bg-card py-10">
          <EmptyState
            illustration="search"
            title="Belum ada satker untuk digambarkan"
            description="Belum ada satker dengan pegawai aktif maupun kode BPS. Impor ABK atau lengkapi data satker terlebih dahulu."
            compact
          />
        </div>
      ) : (
        <PohonUnitKerjaView hasil={hasil} />
      )}
    </div>
  );
}
