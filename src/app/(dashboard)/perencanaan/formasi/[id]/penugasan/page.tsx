import { notFound } from "next/navigation";
import { prisma } from "@/infrastructure/database/prisma/client";
import { AppRole } from "@/generated/prisma/enums";
import { requirePageRole } from "@/shared/lib/authz";
import { PenugasanForm } from "./penugasan-form";
import { StatusPegawai } from "@/generated/prisma/enums";
import { Card, CardContent } from "@bpsprovkaltara/design-system";
import { PageHeader } from "@bpsprovkaltara/design-system";
import { SetBreadcrumbLabel } from "@/presentation/components/layout/set-breadcrumb-label";

export default async function PenugasanPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requirePageRole([AppRole.SUPER_ADMIN, AppRole.ADMIN]);
  const { id } = await params;

  const formasi = await prisma.formasiJabatan.findFirst({
    where: { id, deletedAt: null },
    select: {
      jabatan: { select: { nama: true } },
      satkerId: true,
      satker: { select: { name: true } },
    },
  });

  if (!formasi) notFound();

  const pegawai = await prisma.pegawai.findMany({
    where: {
      unitKerjaId: formasi.satkerId,
      deletedAt: null,
      status: StatusPegawai.AKTIF,
      penugasanJabatan: { none: { tglSelesai: null } },
    },
    select: { id: true, namaLengkap: true, nip: true },
    orderBy: { namaLengkap: "asc" },
  });

  return (
    <div className="space-y-6">
      <SetBreadcrumbLabel label={formasi.jabatan.nama} />
      <PageHeader title="Tambah Penugasan" description={formasi.satker.name} />

      <Card>
        <CardContent className="pt-6">
          <PenugasanForm
            formasiId={id}
            pegawaiOptions={pegawai.map((p) => ({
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
