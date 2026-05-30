import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/infrastructure/database/prisma/client";
import { PenugasanForm } from "./penugasan-form";
import { Card, CardContent, PageHeader } from "@bpsprovkaltara/design-system";

export default async function PenugasanPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const [formasi, pegawai] = await Promise.all([
    prisma.formasiJabatan.findFirst({
      where: { id, deletedAt: null },
      select: { namaJabatan: true, satker: { select: { name: true } } },
    }),
    prisma.pegawai.findMany({
      where: { deletedAt: null },
      select: { id: true, namaLengkap: true, nip: true },
      orderBy: { namaLengkap: "asc" },
    }),
  ]);

  if (!formasi) notFound();

  return (
    <div className="space-y-4">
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
