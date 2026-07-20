import { prisma } from "@/infrastructure/database/prisma/client";
import { FormasiCreateForm } from "./formasi-create-form";
import { requirePageRole } from "@/shared/lib/authz";
import { AppRole } from "@/generated/prisma/client";
import { Card, CardContent } from "@bpsprovkaltara/design-system";
import { PageHeader } from "@bpsprovkaltara/design-system";
import { BackLink } from "@/components/ui/back-link";

export default async function FormasiBaruPage() {
  await requirePageRole([AppRole.SUPER_ADMIN, AppRole.ADMIN]);
  const [satker, jenjang] = await Promise.all([
    prisma.unitKerja.findMany({
      where: { deletedAt: null, kodeBps: { not: null } },
      select: { id: true, name: true },
      orderBy: { kodeBps: "asc" },
    }),
    prisma.jenjangJabatan.findMany({
      select: { id: true, nama: true },
      orderBy: [{ kategori: "asc" }, { koefisienTahunan: "asc" }],
    }),
  ]);

  return (
    <div className="space-y-4">
      <div>
        <BackLink href="/perencanaan/formasi" label="Daftar Formasi" />
      </div>
      <PageHeader
          titleClassName="font-display"
        title="Tambah Formasi Jabatan"
        description="Definisikan jabatan baru pada satu satuan kerja. Angka kebutuhan tahunan dan penugasan pegawai diisi setelah formasi tersimpan."
      />

      <Card>
        <CardContent className="pt-6">
          <FormasiCreateForm
            satkerOptions={satker.map((s) => ({ id: s.id, nama: s.name }))}
            jenjangOptions={jenjang.map((j) => ({ id: j.id, nama: j.nama }))}
          />
        </CardContent>
      </Card>
    </div>
  );
}
