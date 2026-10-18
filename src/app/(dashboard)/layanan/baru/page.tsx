import { redirect } from "next/navigation";
import { PageHeader } from "@bpsprovkaltara/design-system";
import { requirePageRole } from "@/shared/lib/authz";
import { AppRole } from "@/shared/lib/roles";
import { unwrap } from "@/interface-adapters/http/unwrap";
import { resolveKapasitasLayananUseCase } from "@/application/composition/layanan";
import { BuatTiketForm } from "./buat-tiket-form";

export default async function AjukanTiketPage() {
  const session = await requirePageRole(Object.values(AppRole));
  const kapasitas = unwrap(
    await resolveKapasitasLayananUseCase().execute({ userId: session.user.id }),
  );
  if (!kapasitas.punyaPegawai || kapasitas.alasanTertutup !== null) redirect("/layanan");

  return (
    <div className="space-y-6">
      <PageHeader
        title="Ajukan Konsultasi"
        description="Pertanyaan Anda dijawab oleh petugas kepegawaian satuan kerja Anda."
      />
      <BuatTiketForm />
    </div>
  );
}
