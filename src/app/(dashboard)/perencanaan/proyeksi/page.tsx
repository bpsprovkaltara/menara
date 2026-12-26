import { requireScopedPage, scopeKepalaKosong } from "@/shared/lib/authz";
import { DASHBOARD_ROLES } from "@/shared/lib/roles";
import { resolveProyeksiPerencanaanUseCase } from "@/application/composition/abk";
import { unwrap } from "@/interface-adapters/http/unwrap";
import { EmptyState } from "@/presentation/components/patterns/empty-state";
import { PageHeader } from "@/presentation/components/ui/page-header";
import { SectionCard } from "@/presentation/components/patterns/section-card";
import { JENIS_RENCANA_LABELS, RENCANA_OVERLAY_IGNORE_LABELS } from "@/shared/constants";
import { SatkerFilterChipsNav } from "@/presentation/components/app/satker-filter-chips";
import { ListToolbar } from "@/presentation/components/patterns/list-toolbar";
import { ProyeksiMatrix } from "./proyeksi-matrix";
import { KepalaScopeEmptyState } from "@/app/(dashboard)/kepala/scope-empty-state";
import { PerencanaanTabs, TAB_RENCANA_PROYEKSI } from "../tab-perencanaan";

function pickString(value: string | string[] | undefined): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

export default async function ProyeksiPerencanaanPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { scope } = await requireScopedPage(DASHBOARD_ROLES);
  const params = await searchParams;

  // Scope KEPALA kosong ([]) — hasil kosong eksplisit, jangan render tabel
  // kosong senyap (konsisten dengan /perencanaan/rencana).
  if (scopeKepalaKosong(scope)) {
    return (
      <div className="space-y-6">
        <PerencanaanTabs
          tabs={TAB_RENCANA_PROYEKSI}
          pathname="/perencanaan/proyeksi"
          label="Rencana dan proyeksi"
        />
        <PageHeader
          title="Proyeksi Perencanaan"
          description="Proyeksi kebutuhan vs ketersediaan pegawai multi-tahun berdasarkan rencana penugasan."
        />
        <KepalaScopeEmptyState />
      </div>
    );
  }

  const result = unwrap(
    await resolveProyeksiPerencanaanUseCase().execute({
      satkerId: pickString(params.satkerId),
      satkerIds: scope ?? undefined,
    })
  );

  const satkerAktif = result.satker[0];
  const namaSatkerAktif = result.satkerOptions.find(
    (option) => option.id === result.satkerAktif
  )?.nama;

  return (
    <div className="space-y-4">
      <h1 className="sr-only">Proyeksi Perencanaan</h1>
      <PerencanaanTabs
        tabs={TAB_RENCANA_PROYEKSI}
        pathname="/perencanaan/proyeksi"
        label="Rencana dan proyeksi"
      />
      <ListToolbar
        chips={
          <SatkerFilterChipsNav
            nowrap
            basePath="/perencanaan/proyeksi"
            items={result.satkerOptions.map((s) => ({ id: s.id, nama: s.nama }))}
            selectedId={result.satkerAktif}
          />
        }
        summary={`${namaSatkerAktif ? `${namaSatkerAktif} · tahun ${result.tahunKolom.join(", ")} · ` : ""}kebutuhan vs ketersediaan pegawai, rencana di-overlay di atas kondisi aktual`}
      />

      <SectionCard contentClassName="pt-6">
        {!satkerAktif || result.tahunKolom.length === 0 ? (
          <EmptyState
            illustration="empty"
            title="Belum ada data proyeksi"
            description="Tambahkan kebutuhan formasi untuk tahun berjalan atau tahun berikutnya untuk mulai memproyeksikan."
            compact
          />
        ) : (
          <ProyeksiMatrix satker={satkerAktif} tahunKolom={result.tahunKolom} />
        )}
      </SectionCard>

      {result.rencanaDiabaikan.length > 0 && (
        <details className="menara-disclosure rounded-lg border border-border-subtle bg-card p-4 shadow-elevation-1">
          <summary className="cursor-pointer text-sm font-semibold text-foreground">
            {result.rencanaDiabaikan.length} rencana diabaikan
          </summary>
          <ul className="mt-3 space-y-3 text-sm text-muted-foreground">
            {result.rencanaDiabaikan.map((item) => (
              <li
                key={item.rencanaId}
                className="border-t border-border-subtle pt-3 first:border-t-0 first:pt-0"
              >
                <div className="font-medium text-foreground">
                  {item.jenis && item.tahun
                    ? `${JENIS_RENCANA_LABELS[item.jenis]} ${item.tahun}${
                        item.pegawaiNama ? ` — ${item.pegawaiNama}` : ""
                      }${item.jabatanNama ? ` → ${item.jabatanNama}` : ""}`
                    : "Rencana tidak ditemukan"}
                </div>
                <div>{RENCANA_OVERLAY_IGNORE_LABELS[item.alasan]}</div>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
