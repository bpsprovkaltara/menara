import { notFound } from "next/navigation";
import { AppRole } from "@/generated/prisma/enums";
import { requirePageRole } from "@/shared/lib/authz";
import { unwrap } from "@/interface-adapters/http/unwrap";
import { resolveGetKebutuhanFormDataUseCase } from "@/application/composition/perencanaan";
import { KebutuhanForm } from "./kebutuhan-form";
import { Card, CardContent } from "@bpsprovkaltara/design-system";
import { PageHeader } from "@bpsprovkaltara/design-system";
import { SetBreadcrumbLabel } from "@/presentation/components/layout/set-breadcrumb-label";

export default async function KebutuhanPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  await requirePageRole([AppRole.SUPER_ADMIN, AppRole.ADMIN]);
  const { id } = await params;
  const sp = await searchParams;
  const tahunParam = typeof sp.tahun === "string" ? Number(sp.tahun) : NaN;
  const tahunDefault =
    Number.isInteger(tahunParam) && tahunParam >= 2000 && tahunParam <= 2100
      ? tahunParam
      : new Date().getFullYear();

  const data = unwrap(
    await resolveGetKebutuhanFormDataUseCase().execute({
      formasiId: id,
      tahun: tahunDefault,
    })
  );
  const { formasi, jenjangOptions, existing } = data;

  if (!formasi) notFound();

  return (
    <div className="space-y-6">
      <SetBreadcrumbLabel label={formasi.jabatanNama} />
      <PageHeader
        title="Set Kebutuhan Tahunan"
        description={`${formasi.satkerNama} · Menyimpan ulang dengan tahun yang sama akan menimpa angka sebelumnya.`}
      />

      <Card>
        <CardContent className="pt-6">
          <KebutuhanForm
            formasiId={id}
            jenjangOptions={jenjangOptions}
            defaults={{
              tahun: existing?.tahun ?? tahunDefault,
              kebutuhan: existing?.kebutuhan ?? 0,
              detail:
                existing?.detail.map((d) => ({
                  jenjangJabatanId: d.jenjangJabatanId,
                  jumlah: d.jumlah,
                })) ?? [],
            }}
          />
        </CardContent>
      </Card>
    </div>
  );
}
