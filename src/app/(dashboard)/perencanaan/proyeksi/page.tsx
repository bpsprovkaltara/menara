import { requirePageRole, resolveUnitScopeForSession } from "@/shared/lib/authz";
import { AppRole } from "@/generated/prisma/enums";
import { prisma } from "@/infrastructure/database/prisma/client";
import { resolveProyeksiPerencanaanUseCase } from "@/application/composition/abk";
import { unwrap } from "@/interface-adapters/http/unwrap";
import { Card, EmptyState, PageHeader } from "@bpsprovkaltara/design-system";
import { SectionCard } from "@/presentation/components/ui/section-card";
import { JENIS_RENCANA_LABELS, RENCANA_OVERLAY_IGNORE_LABELS } from "@/shared/constants";
import { SatkerFilterChipsNav } from "@/presentation/components/ui/satker-filter-chips";
import { ProyeksiMatrix } from "./proyeksi-matrix";

function pickString(value: string | string[] | undefined): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

export default async function ProyeksiPerencanaanPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const session = await requirePageRole([
    AppRole.SUPER_ADMIN,
    AppRole.ADMIN,
    AppRole.KEPALA,
  ]);
  const scope = await resolveUnitScopeForSession(session);
  const params = await searchParams;

  // Scope KEPALA kosong ([]) — hasil kosong eksplisit, jangan render tabel
  // kosong senyap (konsisten dengan /perencanaan/rencana).
  if (scope !== null && scope.length === 0) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Proyeksi Perencanaan"
          description="Proyeksi kebutuhan vs ketersediaan pegawai multi-tahun berdasarkan rencana penugasan."
        />
        <Card className="p-6">
          <EmptyState
            illustration="empty"
            title="Anda belum ditetapkan sebagai kepala unit kerja mana pun"
            description="Hubungi Super Admin untuk menetapkan Anda sebagai kepala satuan kerja di halaman Unit Kerja."
            compact
          />
        </Card>
      </div>
    );
  }

  const result = unwrap(
    await resolveProyeksiPerencanaanUseCase().execute({
      satkerId: pickString(params.satkerId),
      satkerIds: scope ?? undefined,
    })
  );

  const rencanaIds = result.rencanaDiabaikan.map((item) => item.rencanaId);
  const rencanaRows = rencanaIds.length
    ? await prisma.rencanaPenugasan.findMany({
        where: { id: { in: rencanaIds } },
        select: {
          id: true,
          jenis: true,
          tahun: true,
          pegawai: { select: { namaLengkap: true } },
          formasiJabatan: { select: { jabatan: { select: { nama: true } } } },
        },
      })
    : [];
  const rencanaById = new Map(rencanaRows.map((row) => [row.id, row]));

  const satkerAktif = result.satker[0];
  const namaSatkerAktif = result.satkerOptions.find(
    (option) => option.id === result.satkerAktif
  )?.nama;

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <PageHeader
          title="Proyeksi Perencanaan"
          description={
            namaSatkerAktif
              ? `${namaSatkerAktif} · Tahun ${result.tahunKolom.join(", ")} · kebutuhan vs ketersediaan pegawai, dengan rencana promosi/mutasi/pengadaan/keluar di-overlay di atas kondisi aktual.`
              : "Proyeksi kebutuhan vs ketersediaan pegawai multi-tahun, dengan rencana promosi/mutasi/pengadaan/keluar di-overlay di atas kondisi aktual."
          }
        />

        <SatkerFilterChipsNav
          label="Satuan Kerja"
          basePath="/perencanaan/proyeksi"
          items={result.satkerOptions.map((s) => ({ id: s.id, nama: s.nama }))}
          selectedId={result.satkerAktif}
        />
      </div>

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
        <details className="rounded-lg border border-border-subtle bg-card p-4 shadow-elevation-1">
          <summary className="cursor-pointer text-sm font-semibold text-foreground">
            {result.rencanaDiabaikan.length} rencana diabaikan
          </summary>
          <ul className="mt-3 space-y-3 text-sm text-muted-foreground">
            {result.rencanaDiabaikan.map((item) => {
              const rencana = rencanaById.get(item.rencanaId);
              return (
                <li
                  key={item.rencanaId}
                  className="border-t border-border-subtle pt-3 first:border-t-0 first:pt-0"
                >
                  <div className="font-medium text-foreground">
                    {rencana
                      ? `${JENIS_RENCANA_LABELS[rencana.jenis]} ${rencana.tahun}${
                          rencana.pegawai ? ` — ${rencana.pegawai.namaLengkap}` : ""
                        }${
                          rencana.formasiJabatan
                            ? ` → ${rencana.formasiJabatan.jabatan.nama}`
                            : ""
                        }`
                      : "Rencana tidak ditemukan"}
                  </div>
                  <div>{RENCANA_OVERLAY_IGNORE_LABELS[item.alasan]}</div>
                </li>
              );
            })}
          </ul>
        </details>
      )}
    </div>
  );
}
