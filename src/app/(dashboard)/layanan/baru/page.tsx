import { redirect } from "next/navigation";
import { PageHeader } from "@/presentation/components/ui/page-header";
import { requirePageRole } from "@/shared/lib/authz";
import { AppRole } from "@/shared/lib/roles";
import { unwrap } from "@/interface-adapters/http/unwrap";
import {
  resolveDaftarPegawaiPenerimaUseCase,
  resolveKapasitasLayananUseCase,
} from "@/application/composition/layanan";
import { BuatTiketForm } from "./buat-tiket-form";

export default async function AjukanTiketPage() {
  const session = await requirePageRole(Object.values(AppRole));
  const kapasitas = unwrap(
    await resolveKapasitasLayananUseCase().execute({ userId: session.user.id }),
  );
  if (!kapasitas.bolehAjukan) redirect("/layanan");
  const pegawai = unwrap(
    await resolveDaftarPegawaiPenerimaUseCase().execute({ userId: session.user.id }),
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Ajukan Layanan"
        description="Konsultasi dan permintaan Anda dijawab oleh petugas kepegawaian satuan kerja Anda."
      />
      <BuatTiketForm
        opsiPegawai={pegawai.map((p) => ({ value: p.pegawaiId, label: `${p.nama} — ${p.unitKerjaNama}` }))}
      />
    </div>
  );
}
