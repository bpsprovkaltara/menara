import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/infrastructure/database/prisma/client";
import { KebutuhanForm } from "./kebutuhan-form";
import { Card, CardContent } from "@bpsprovkaltara/design-system";
import { PageHeader } from "@/components/ui/page-header";
import { SetBreadcrumbLabel } from "@/components/layout/set-breadcrumb-label";

export default async function KebutuhanPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const tahunParam = typeof sp.tahun === "string" ? Number(sp.tahun) : NaN;
  const tahunDefault =
    Number.isInteger(tahunParam) && tahunParam >= 2000 && tahunParam <= 2100
      ? tahunParam
      : new Date().getFullYear();

  const [formasi, jenjang] = await Promise.all([
    prisma.formasiJabatan.findFirst({
      where: { id, deletedAt: null },
      include: { satker: { select: { name: true } } },
    }),
    prisma.jenjangJabatan.findMany({
      select: { id: true, nama: true },
      orderBy: [{ kategori: "asc" }, { koefisienTahunan: "asc" }],
    }),
  ]);

  if (!formasi) notFound();

  // Prefill bila baris kebutuhan untuk (formasi, tahun) sudah ada.
  const existing = await prisma.kebutuhanPegawai.findUnique({
    where: {
      formasiJabatanId_tahun: { formasiJabatanId: id, tahun: tahunDefault },
    },
    include: { detail: true },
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
      <PageHeader
        title="Set Kebutuhan Tahunan"
        description={`${formasi.satker.name} · Menyimpan ulang dengan tahun yang sama akan menimpa angka sebelumnya.`}
      />

      <Card>
        <CardContent className="pt-6">
          <KebutuhanForm
            formasiId={id}
            jenjangOptions={jenjang.map((j) => ({ id: j.id, nama: j.nama }))}
            defaults={{
              tahun: existing?.tahun ?? tahunDefault,
              kebutuhan: existing?.kebutuhan ?? 0,
              existing: existing?.existing ?? 0,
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
