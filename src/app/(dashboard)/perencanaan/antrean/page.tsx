import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { CheckCircle2 } from "lucide-react";
import { DataTableCard } from "@/presentation/components/patterns/data-table-card";
import { ListToolbar } from "@/presentation/components/patterns/list-toolbar";
import { StatusBadge } from "@/presentation/components/ui/status-badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/presentation/components/ui/table";
import { TableEmpty } from "@/presentation/components/ui/table-empty";
import { DASHBOARD_ROLES, WRITE_ROLES } from "@/shared/lib/roles";
import { unwrap } from "@/interface-adapters/http/unwrap";
import { resolveAntreanBelumDitempatkanUseCase } from "@/application/composition/penugasan-jabatan";
import { requireScopedPage, scopeKepalaKosong } from "@/shared/lib/authz";
import { KepalaScopeEmptyState } from "@/app/(dashboard)/kepala/scope-empty-state";
import { PerencanaanTabs, TAB_FORMASI_PENEMPATAN } from "../tab-perencanaan";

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
  const { session, scope } = await requireScopedPage(DASHBOARD_ROLES);
  // KEPALA hanya membaca: papan penempatan dan katalog khusus admin, jadi
  // tautan tindak lanjut dan tab saudara disembunyikan supaya tidak ada
  // tautan yang langsung memantulkan KEPALA ke dashboard.
  const bisaMenindaklanjuti = WRITE_ROLES.includes(session.user.role);
  if (scopeKepalaKosong(scope)) {
    return <KepalaScopeEmptyState />;
  }

  const hasil = unwrap(
    await resolveAntreanBelumDitempatkanUseCase().execute({ satkerIds: scope })
  );

  return (
    <div className="space-y-4">
      <h1 className="sr-only">Belum Ditempatkan</h1>
      {bisaMenindaklanjuti && (
        <PerencanaanTabs
          tabs={TAB_FORMASI_PENEMPATAN}
          pathname="/perencanaan/antrean"
          label="Formasi dan penempatan"
        />
      )}
      <ListToolbar
        summary={
          <>
            {hasil.baris.length} pegawai aktif belum punya penugasan ke formasi mana pun
            {(
              Object.keys(LABEL_ALASAN) as Array<keyof typeof LABEL_ALASAN>
            ).map((alasan) => (
              <span key={alasan}>
                {" · "}
                {LABEL_ALASAN[alasan]}{" "}
                <span className="font-semibold text-content-primary">
                  {hasil.ringkasan[alasan]}
                </span>
              </span>
            ))}
          </>
        }
      />

      <DataTableCard>
        <Table className="table-polished">
          <TableHeader>
            <TableRow>
              <TableHead>Pegawai</TableHead>
              <TableHead>Satuan kerja</TableHead>
              <TableHead>Sebab</TableHead>
              <TableHead className="text-right">Aksi</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {hasil.baris.length === 0 && (
              <TableEmpty
                colSpan={4}
                icon={CheckCircle2}
                title="Tidak ada antrean"
                description="Semua pegawai aktif sudah punya penugasan ke formasi."
              />
            )}
            {hasil.baris.map((row) => (
              <TableRow key={row.pegawaiId}>
                <TableCell className="align-top">
                  <div className="font-medium text-content-primary">
                    {row.namaLengkap}
                  </div>
                  <div className="text-xs text-content-secondary">
                    {row.jabatanSumber}
                  </div>
                </TableCell>
                <TableCell className="align-top text-content-secondary">
                  {row.satkerNama}
                </TableCell>
                <TableCell className="align-top">
                  <StatusBadge
                    variant={
                      row.alasan === "ADA_KURSI_KOSONG" ? "default" : "outline"
                    }
                  >
                    {LABEL_ALASAN[row.alasan]}
                  </StatusBadge>
                  <div className="mt-1 text-xs text-content-secondary">
                    {row.alasan === "ADA_KURSI_KOSONG"
                      ? `${row.kursiKosong} kursi cocok masih kosong`
                      : PENJELASAN_ALASAN[row.alasan]}
                  </div>
                </TableCell>
                <TableCell className="align-top text-right">
                  {bisaMenindaklanjuti ? (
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
                  ) : (
                    <span className="text-xs text-content-secondary">
                      Ditindaklanjuti admin
                    </span>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </DataTableCard>
    </div>
  );
}
