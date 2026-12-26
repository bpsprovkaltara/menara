import { requirePageRole } from "@/shared/lib/authz";
import { WRITE_ROLES } from "@/shared/lib/roles";
import { resolveKelolaPemetaanNama } from "@/application/composition/abk-name-mapping";
import { unwrap } from "@/interface-adapters/http/unwrap";
import { PemetaanNamaView } from "./pemetaan-nama-view";
import { ReferensiAbkHeader } from "../referensi-abk-header";

export default async function PemetaanNamaPage() {
  await requirePageRole(WRITE_ROLES);
  const useCase = resolveKelolaPemetaanNama();
  const [rows, options] = await Promise.all([useCase.list(), useCase.options()]);
  return <div className="space-y-4">
    <h1 className="sr-only">Pemetaan Nama ABK</h1>
    <ReferensiAbkHeader pathname="/perencanaan/pemetaan-nama" />
    <PemetaanNamaView rows={unwrap(rows)} options={unwrap(options)} />
  </div>;
}
