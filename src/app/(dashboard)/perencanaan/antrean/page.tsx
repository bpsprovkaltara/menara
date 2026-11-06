import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { EmptyState } from "@/presentation/components/patterns/empty-state";
import { PageHeader } from "@/presentation/components/ui/page-header";
import { StatusBadge } from "@/presentation/components/ui/status-badge";
import { DASHBOARD_ROLES } from "@/shared/lib/roles";
import { unwrap } from "@/interface-adapters/http/unwrap";
import { resolveAntreanBelumDitempatkanUseCase } from "@/application/composition/penugasan-jabatan";
import { requireScopedPage, scopeKepalaKosong } from "@/shared/lib/authz";
import { KepalaScopeEmptyState } from "@/app/(dashboard)/kepala/scope-empty-state";

/**
 * Antrean pegawai yang belum punya penugasan, lintas satker.
 *
 * Halaman ini yang memberi tempat bagi sisa pengisian awal katalog: tanpa
 * daftar kerja, baris yang tidak teresolusi hanya jadi angka di laporan skrip
 * dan tidak pernah dibereskan siapa pun.
 */

const LABEL_ALASAN = {
  ADA_KURSI_KOSONG: "Ada kursi kosong",
  TANPA_KURSI_KOSONG: "Kursi penuh / belum ada",
  JABATAN_TIDAK_DIKENAL: "Jabatan belum dikenali",
} as const;

const PENJELASAN_ALASAN = {
  ADA_KURSI_KOSONG:
    "Formasi yang cocok tersedia dan masih kosong — tinggal ditempatkan.",
  TANPA_KURSI_KOSONG:
    "Formasi yang cocok sudah terisi semua atau belum ada di satker itu. Butuh formasi, bukan penempatan.",
  JABATAN_TIDAK_DIKENAL:
    "Teks jabatannya belum tertaut katalog — biasanya karena berisi keterangan umum seperti “Staf”.",
} as const;

export default async function AntreanPage() {
  const { scope } = await requireScopedPage(DASHBOARD_ROLES);
  if (scopeKepalaKosong(scope)) {
    return <KepalaScopeEmptyState />;
  }

  const hasil = unwrap(
    await resolveAntreanBelumDitempatkanUseCase().execute({ satkerIds: scope })
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Belum Ditempatkan"
        description={`${hasil.baris.length} pegawai aktif belum punya penugasan ke formasi mana pun`}
      />

      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {(
          Object.keys(LABEL_ALASAN) as Array<keyof typeof LABEL_ALASAN>
        ).map((alasan) => (
          <div
            key={alasan}
            className="rounded-lg border border-border-subtle bg-card p-4"
          >
            <dt className="text-sm text-content-secondary">
              {LABEL_ALASAN[alasan]}
            </dt>
            <dd className="mt-1 text-2xl font-semibold tabular-nums text-content-primary">
              {hasil.ringkasan[alasan]}
            </dd>
            <p className="mt-2 text-xs text-content-secondary">
              {PENJELASAN_ALASAN[alasan]}
            </p>
          </div>
        ))}
      </dl>

      {hasil.baris.length === 0 ? (
        <div className="rounded-lg border border-border-subtle bg-card py-10">
          <EmptyState
            illustration="success"
            title="Tidak ada antrean"
            description="Semua pegawai aktif sudah punya penugasan ke formasi."
            compact
          />
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border-subtle bg-card">
          <table className="w-full text-sm">
            <thead className="border-b border-border-subtle text-left text-content-secondary">
              <tr>
                <th scope="col" className="p-3 font-medium">Pegawai</th>
                <th scope="col" className="p-3 font-medium">Satuan kerja</th>
                <th scope="col" className="p-3 font-medium">Sebab</th>
                <th scope="col" className="p-3 text-right font-medium">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {hasil.baris.map((row) => (
                <tr key={row.pegawaiId}>
                  <td className="p-3 align-top">
                    <div className="font-medium text-content-primary">
                      {row.namaLengkap}
                    </div>
                    <div className="text-xs text-content-secondary">
                      {row.jabatanSumber}
                    </div>
                  </td>
                  <td className="p-3 align-top text-content-secondary">
                    {row.satkerNama}
                  </td>
                  <td className="p-3 align-top">
                    <StatusBadge
                      variant={
                        row.alasan === "ADA_KURSI_KOSONG" ? "default" : "outline"
                      }
                    >
                      {LABEL_ALASAN[row.alasan]}
                    </StatusBadge>
                    {row.alasan === "ADA_KURSI_KOSONG" && (
                      <div className="mt-1 text-xs text-content-secondary">
                        {row.kursiKosong} kursi cocok masih kosong
                      </div>
                    )}
                  </td>
                  <td className="p-3 align-top text-right">
                    <Link
                      href={
                        row.alasan === "JABATAN_TIDAK_DIKENAL"
                          ? "/perencanaan/jabatan"
                          : `/perencanaan/penempatan?satkerId=${row.satkerId}`
                      }
                      className="inline-flex items-center gap-1 text-brand-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-primary"
                    >
                      {row.alasan === "JABATAN_TIDAK_DIKENAL"
                        ? "Buka katalog"
                        : "Buka papan penempatan"}
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
