import { notFound, redirect } from "next/navigation";
import { PageHeader } from "@/presentation/components/ui/page-header";
import { SetBreadcrumbLabel } from "@/presentation/components/layout/set-breadcrumb-label";
import { requirePageRole } from "@/shared/lib/authz";
import { AppRole } from "@/shared/lib/roles";
import { unwrap } from "@/interface-adapters/http/unwrap";
import {
  resolveDaftarPegawaiPenerimaUseCase,
  resolveGetTiketUseCase,
} from "@/application/composition/layanan";
import { NotFoundError } from "@/core/errors/domain-error";
import { isErr } from "@/shared-kernel/result";
import { UbahSuratTugasForm } from "./ubah-surat-tugas-form";

type Params = { params: Promise<{ id: string }> };

export default async function UbahSuratTugasPage({ params }: Params) {
  const session = await requirePageRole(Object.values(AppRole));
  const { id } = await params;
  const hasil = await resolveGetTiketUseCase().execute({ userId: session.user.id, tiketId: id });
  if (isErr(hasil) && hasil.error instanceof NotFoundError) notFound();
  const { tiket, suratTugas, bolehUbahSuratTugas, peranSaya } = unwrap(hasil);
  const sebagaiPetugas = peranSaya === "PENJAWAB";
  if (!suratTugas || !bolehUbahSuratTugas) redirect(`/layanan/${id}`);

  const pegawai = unwrap(
    await resolveDaftarPegawaiPenerimaUseCase().execute({ userId: session.user.id }),
  );

  return (
    <div className="space-y-6">
      <SetBreadcrumbLabel label={tiket.judul} />
      <PageHeader
        title="Ubah data surat tugas"
        description={
          sebagaiPetugas
            ? "Petugas dapat mengubah semua isian selama tiket diproses dan naskah belum dikunci."
            : "Dapat diubah selama belum diproses petugas."
        }
      />
      <UbahSuratTugasForm
        tiketId={tiket.id}
        awal={suratTugas}
        opsiPegawai={pegawai.map((p) => ({ value: p.pegawaiId, label: `${p.nama} — ${p.unitKerjaNama}` }))}
        sebagaiPetugas={sebagaiPetugas}
      />
    </div>
  );
}
