import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/infrastructure/database/prisma/client";
import { PenugasanForm } from "./penugasan-form";
import { StatusPegawai } from "@/generated/prisma/enums";
import { Card, CardContent } from "@bpsprovkaltara/design-system";
import { PageHeader } from "@/components/ui/page-header";
import { SetBreadcrumbLabel } from "@/components/layout/set-breadcrumb-label";

export default async function PenugasanPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const formasi = await prisma.formasiJabatan.findFirst({
    where: { id, deletedAt: null },
    select: {
      namaJabatan: true,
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
    <div className="space-y-4">
      <SetBreadcrumbLabel label={formasi.namaJabatan} />
      <div>
        <Link
          href={`/perencanaan/formasi/${id}`}
          className="text-sm text-muted-foreground hover:text-foreground"
        >
          ← {formasi.namaJabatan}
        </Link>
      </div>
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
