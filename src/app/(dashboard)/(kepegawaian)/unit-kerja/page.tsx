import { EmptyState } from "@/presentation/components/patterns/empty-state";
import { PageHeader } from "@/presentation/components/ui/page-header";
import { unwrap } from "@/interface-adapters/http/unwrap";
import { resolvePohonUnitKerjaUseCase } from "@/application/composition/unit-kerja";
import { requirePageRole } from "@/shared/lib/authz";
import { HR_READ_ROLES } from "@/shared/lib/roles";
import { PohonUnitKerjaView } from "./pohon-unit-kerja-view";

/**
 * Daftar pohon organisasi unit kerja sebagai pintu masuk profil per unit.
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
  await requirePageRole(HR_READ_ROLES);
  const params = await searchParams;
  const hasil = unwrap(
    await resolvePohonUnitKerjaUseCase().execute({
      tahun: pickYear(pickString(params.tahun)),
    })
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Unit Kerja"
        description={`${hasil.ringkasan.totalSatker} satker · ${hasil.ringkasan.totalFormasi} formasi terisi · ${hasil.ringkasan.totalPegawai} pegawai · ${hasil.ringkasan.totalLuarFormasi} luar formasi — tahun ${hasil.tahun}`}
      />

      {hasil.pohon.length === 0 ? (
        <div className="rounded-lg border border-border-subtle bg-card py-10">
          <EmptyState
            illustration="empty"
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
