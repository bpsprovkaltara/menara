import { notFound } from "next/navigation";
import { requirePageRole } from "@/shared/lib/authz";
import { HR_READ_ROLES } from "@/shared/lib/roles";
import { unwrap } from "@/interface-adapters/http/unwrap";
import { resolveGetPenugasanFormDataUseCase } from "@/application/composition/perencanaan";
import { PenugasanForm } from "./penugasan-form";
import { Card, CardContent } from "@/presentation/components/ui/card";
import { PageHeader } from "@/presentation/components/ui/page-header";
import { SetBreadcrumbLabel } from "@/presentation/components/layout/set-breadcrumb-label";

export default async function PenugasanPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requirePageRole(HR_READ_ROLES);
  const { id } = await params;

  const { formasi, pegawaiOptions } = unwrap(
    await resolveGetPenugasanFormDataUseCase().execute({ formasiId: id })
  );

  if (!formasi) notFound();

  return (
    <div className="space-y-6">
      <SetBreadcrumbLabel label={formasi.jabatanNama} />
      <PageHeader title="Tambah Penugasan" description={formasi.satkerNama} />

      <Card>
        <CardContent className="pt-6">
          <PenugasanForm
            formasiId={id}
            pegawaiOptions={pegawaiOptions.map((p) => ({
              id: p.id,
              nama: p.namaLengkap,
              nip: p.nip,
            }))}
          />
        </CardContent>
      </Card>
    </div>
  );
}
