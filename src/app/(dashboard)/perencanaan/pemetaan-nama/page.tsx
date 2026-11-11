import { requirePageRole } from "@/shared/lib/authz";
import { WRITE_ROLES } from "@/shared/lib/roles";
import { resolveKelolaPemetaanNama } from "@/application/composition/abk-name-mapping";
import { unwrap } from "@/interface-adapters/http/unwrap";
import { PageHeader } from "@/presentation/components/ui/page-header";
import { AppLinkButton } from "@/presentation/lib/ds-link";
import { PemetaanNamaView } from "./pemetaan-nama-view";

export default async function PemetaanNamaPage() {
  await requirePageRole(WRITE_ROLES);
  const useCase = resolveKelolaPemetaanNama();
  const [rows, options] = await Promise.all([useCase.list(), useCase.options()]);
  return <div className="space-y-6">
    <PageHeader title="Pemetaan Nama ABK" description="Hubungkan ejaan workbook ke pegawai aktif pada satker yang sama. Setiap perubahan dicatat bersama alasan." action={<AppLinkButton href="/perencanaan" variant="outline">Kembali ke impor ABK</AppLinkButton>} />
    <PemetaanNamaView rows={unwrap(rows)} options={unwrap(options)} />
  </div>;
}
