import { unwrap } from "@/interface-adapters/http/unwrap";
import { resolveListKatalogJabatanUseCase } from "@/application/composition/jabatan";
import { requirePageRole } from "@/shared/lib/authz";
import { HR_READ_ROLES } from "@/shared/lib/roles";
import { KatalogJabatanView } from "./katalog-jabatan-view";
import { ReferensiAbkHeader } from "../referensi-abk-header";

/**
 * Katalog jabatan kanonis.
 *
 * Sebelum katalog ini ada, nama jabatan diketik bebas di dua tempat sekaligus:
 * per kursi di peta jabatan, dan di data pegawai lengkap dengan sufiks unit
 * yang menempel. Akibatnya "Statistisi Ahli Pertama" hidup sebagai string
 * terpisah di tiap satker dan tidak bisa dicocokkan dengan jabatan pegawai.
 *
 * Halaman ini yang membuat katalog bisa tumbuh tanpa migrasi — termasuk
 * menyerap ejaan sumber yang berbeda sebagai alias.
 */
export default async function KatalogJabatanPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  await requirePageRole(HR_READ_ROLES);
  const params = await searchParams;
  const search =
    typeof params.search === "string" && params.search.trim()
      ? params.search.trim()
      : undefined;

  const daftar = unwrap(
    await resolveListKatalogJabatanUseCase().execute({ search })
  );

  const totalAlias = daftar.reduce((sum, row) => sum + row.alias.length, 0);
  const nonaktif = daftar.filter((row) => !row.aktif).length;

  return (
    <div className="space-y-4">
      <h1 className="sr-only">Katalog Jabatan</h1>
      <ReferensiAbkHeader pathname="/perencanaan/jabatan" />
      <KatalogJabatanView
        daftar={daftar}
        search={search ?? ""}
        summary={`${daftar.length} jabatan · ${totalAlias} ejaan alternatif${
          nonaktif > 0 ? ` · ${nonaktif} nonaktif` : ""
        }`}
      />
    </div>
  );
}
