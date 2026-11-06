import { notFound } from "next/navigation";
import { requirePageRole } from "@/shared/lib/authz";
import { HR_READ_ROLES } from "@/shared/lib/roles";
import { unwrap } from "@/interface-adapters/http/unwrap";
import {
  resolveGetPegawaiUseCase,
  resolveOpsiFormPegawaiUseCase,
} from "@/application/composition/pegawai";
import { isErr } from "@/shared-kernel/result";
import { Card, CardContent } from "@/presentation/components/ui/card";
import { PageHeader } from "@/presentation/components/ui/page-header";
import { SetBreadcrumbLabel } from "@/presentation/components/layout/set-breadcrumb-label";
import { PegawaiEditForm } from "../../pegawai-edit-form";
import {
  mapApiToFormValues,
  type PegawaiFormOptions,
} from "../../pegawai-form-shared";

export default async function PegawaiEditPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requirePageRole(HR_READ_ROLES);

  const { id } = await params;

  const [pegawaiResult, opsiResult] = await Promise.all([
    resolveGetPegawaiUseCase().execute(id),
    resolveOpsiFormPegawaiUseCase().execute({ kecualiPegawaiId: id }),
  ]);
  // Pegawai terhapus/tidak ada → 404, bukan error boundary.
  if (isErr(pegawaiResult)) notFound();
  const pegawai = pegawaiResult.value;
  const opsi = unwrap(opsiResult);

  if (!pegawai) notFound();

  const formOptions: PegawaiFormOptions = {
    unitKerja: opsi.satker.map((s) => ({ id: s.id, nama: s.nama })),
    jenjang: opsi.jenjang,
    golongan: opsi.golongan,
    atasan: opsi.atasan,
  };
  const initialValues = mapApiToFormValues(
    pegawai.toJSON() as unknown as Record<string, unknown>
  );

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <SetBreadcrumbLabel label={pegawai.namaLengkap} />

      <PageHeader

        title={`Edit ${pegawai.namaLengkap}`}
        description="Perbarui data pegawai melalui langkah-langkah berikut."
      />

      {/* p-0 + overflow-hidden: padding dikelola form agar footer sticky bisa
          flush ke tepi card tanpa negative margin. */}
      <Card className="overflow-hidden rounded-2xl border-border-subtle shadow-elevation-1">
        <CardContent className="p-0">
          <PegawaiEditForm
            pegawaiId={id}
            initialValues={initialValues}
            options={formOptions}
          />
        </CardContent>
      </Card>
    </div>
  );
}
