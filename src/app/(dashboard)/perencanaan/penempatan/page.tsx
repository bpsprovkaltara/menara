import { EmptyState } from "@/presentation/components/patterns/empty-state";
import { PageHeader } from "@/presentation/components/ui/page-header";
import { unwrap } from "@/interface-adapters/http/unwrap";
import { resolvePapanPenempatanUseCase } from "@/application/composition/penugasan-jabatan";
import { resolvePetaJabatanUseCase } from "@/application/composition/abk";
import { requirePageRole } from "@/shared/lib/authz";
import { HR_READ_ROLES } from "@/shared/lib/roles";
import { SatkerFilterChipsNav } from "@/presentation/components/app/satker-filter-chips";
import { ListToolbar } from "@/presentation/components/patterns/list-toolbar";
import { PapanPenempatanView } from "./papan-penempatan-view";

/**
 * Papan penempatan per satker — pengganti kolom "Definitif" di workbook ABK.
 *
 * Seluruh kursi satu satker dan seluruh pegawainya yang belum ditempatkan ada
 * di satu layar, dan penempatan disimpan sekaligus dalam satu transaksi.
 * Selama penempatan hanya bisa satu-satu lewat form per formasi, orang akan
 * kembali membuka Excel.
 */
export default async function PenempatanPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  await requirePageRole(HR_READ_ROLES);
  const params = await searchParams;
  const pilih = (value: string | string[] | undefined) =>
    typeof value === "string" && value.trim() ? value.trim() : undefined;

  // Daftar satker dan tahun aktif diambil dari Peta Jabatan supaya keduanya
  // tidak punya gagasan berbeda tentang "tahun berjalan".
  const peta = unwrap(
    await resolvePetaJabatanUseCase().execute({
      tahun: Number(pilih(params.tahun)) || undefined,
    })
  );

  const satkerId = pilih(params.satkerId) ?? peta.satkerAktif;
  if (!satkerId) {
    return (
      <div className="space-y-6">
        <PageHeader title="Penempatan" description="Belum ada satker." />
        <div className="rounded-lg border border-border-subtle bg-card py-10">
          <EmptyState
            illustration="empty"
            title="Belum ada satuan kerja"
            description="Lengkapi data unit kerja terlebih dahulu."
            compact
          />
        </div>
      </div>
    );
  }

  const papan = unwrap(
    await resolvePapanPenempatanUseCase().execute(satkerId, peta.tahun)
  );

  const totalKursiKosong = papan.kursi.filter(
    (row) => row.pengisi.length === 0
  ).length;

  return (
    <div className="space-y-4">
      <h1 className="sr-only">Penempatan</h1>
      <ListToolbar
        chips={
          <SatkerFilterChipsNav
            nowrap
            basePath="/perencanaan/penempatan"
            items={peta.satkerOptions.map(({ id, nama }) => ({ id, nama }))}
            selectedId={satkerId}
          />
        }
        summary={`${papan.satker.nama} · ${papan.kursi.length} formasi · ${totalKursiKosong} kursi kosong · ${papan.belumDitempatkan.length} pegawai belum ditempatkan · tahun ${papan.tahun}`}
      />

      <PapanPenempatanView papan={papan} />
    </div>
  );
}
