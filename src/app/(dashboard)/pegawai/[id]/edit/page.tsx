import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/infrastructure/database/prisma/client";
import { requirePageRole } from "@/shared/lib/authz";
import { AdminRole, StatusPegawai } from "@/generated/prisma/client";
import { Card, CardContent } from "@bpsprovkaltara/design-system";
import { PageHeader } from "@/components/ui/page-header";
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
  await requirePageRole([AdminRole.SUPER_ADMIN, AdminRole.HR_ADMIN]);

  const { id } = await params;

  const [pegawai, satker, jenjang, golongan, atasan] = await Promise.all([
    prisma.pegawai.findFirst({
      where: { id, deletedAt: null },
    }),
    prisma.unitKerja.findMany({
      where: { deletedAt: null, kodeBps: { not: null } },
      select: { id: true, name: true },
      orderBy: { kodeBps: "asc" },
    }),
    prisma.jenjangJabatan.findMany({
      select: { id: true, nama: true },
      orderBy: { nama: "asc" },
    }),
    prisma.golongan.findMany({
      select: { id: true, kode: true },
      orderBy: { batasAtas: "asc" },
    }),
    prisma.pegawai.findMany({
      where: {
        id: { not: id },
        deletedAt: null,
        status: StatusPegawai.AKTIF,
      },
      select: { id: true, namaLengkap: true },
      orderBy: { namaLengkap: "asc" },
    }),
  ]);

  if (!pegawai) notFound();

  const formOptions: PegawaiFormOptions = {
    unitKerja: satker.map((s) => ({ id: s.id, nama: s.name })),
    jenjang: jenjang.map((j) => ({ id: j.id, nama: j.nama })),
    golongan: golongan.map((g) => ({ id: g.id, kode: g.kode })),
    atasan: atasan.map((a) => ({ id: a.id, nama: a.namaLengkap })),
  };
  const initialValues = mapApiToFormValues(pegawai);

  return (
    <div className="space-y-4">
      <div>
        <Link
          href={`/pegawai/${id}`}
          className="text-sm text-content-tertiary transition-colors hover:text-content-primary"
        >
          ? Kembali ke detail pegawai
        </Link>
      </div>

      <PageHeader
        title={`Edit ${pegawai.namaLengkap}`}
        description="Perbarui data pegawai melalui langkah-langkah berikut."
      />

      <Card className="rounded-2xl border-border-subtle shadow-elevation-1">
        <CardContent className="pt-6">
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
