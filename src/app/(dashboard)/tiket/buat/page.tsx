import { AppRole } from "@/generated/prisma/enums";
import { requirePageRole } from "@/shared/lib/authz";
import { PageHeader } from "@bpsprovkaltara/design-system";
import { CreateTiketForm } from "./create-tiket-form";

export default async function BuatTiketPage() {
  await requirePageRole([AppRole.PEGAWAI, AppRole.KEPALA]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Buat Tiket"
        description="Pilih kategori yang paling sesuai, lalu jelaskan kebutuhan Anda."
      />
      <CreateTiketForm />
    </div>
  );
}
