import { notFound } from "next/navigation";
import { IdCard } from "lucide-react";
import { requireScopedPage, scopeKepalaKosong } from "@/shared/lib/authz";
import { AppRole } from "@/generated/prisma/enums";
import { resolveGetDetailPegawaiUseCase } from "@/application/composition/pegawai";
import { isErr } from "@/shared-kernel/result";
import { PageHeader } from "@/presentation/components/ui/page-header";
import { SectionCard } from "@/presentation/components/patterns/section-card";
import { SetBreadcrumbLabel } from "@/presentation/components/layout/set-breadcrumb-label";
import { KepalaScopeEmptyState } from "../../scope-empty-state";
import { RiwayatTimPanel } from "../../../riwayat-tim-panel";

export default async function KepalaPegawaiDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { session, scope } = await requireScopedPage([AppRole.KEPALA]);

  if (scopeKepalaKosong(scope)) {
    return (
      <div className="space-y-6">
        <PageHeader title="Detail Pegawai" />
        <KepalaScopeEmptyState />
      </div>
    );
  }

  const detail = await resolveGetDetailPegawaiUseCase().execute({
    id,
    riwayatSkip: 0,
    riwayatTake: 1,
  });
  // Id tidak ada dan pegawai di luar subtree menjawab 404 yang sama.
  if (isErr(detail) || !scope.includes(detail.value.pegawai.unitKerjaId)) notFound();
  const { pegawai: p, unitKerjaNama } = detail.value;

  return (
    <div className="space-y-6">
      <SetBreadcrumbLabel label={p.namaLengkap} />
      <PageHeader title={p.namaLengkap} description="Identitas singkat dan riwayat tim pegawai." />
      <SectionCard title="Identitas" icon={<IdCard />}>
        <dl className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {[
            ["Nama", p.namaLengkap],
            ["NIP", p.nip],
            ["Jabatan", p.jabatan],
            ["Unit Kerja", unitKerjaNama],
          ].map(([label, nilai]) => (
            <div key={label}>
              <dt className="text-xs text-content-tertiary">{label}</dt>
              <dd className="mt-0.5 text-sm font-medium text-content-primary">{nilai || "-"}</dd>
            </div>
          ))}
        </dl>
      </SectionCard>
      <RiwayatTimPanel
        penampil={{ role: session.user.role, pegawaiId: session.user.pegawaiId ?? null, scope }}
        pegawaiId={p.id}
        unitKerjaId={p.unitKerjaId}
      />
    </div>
  );
}
