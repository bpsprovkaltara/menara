import type { ReactNode } from "react";
import { History } from "lucide-react";
import type { RiwayatTimBaris } from "@/core/repositories/IRiwayatTimQuery";
import { SectionCard } from "@/presentation/components/patterns/section-card";
import { StatusBadge } from "@/presentation/components/ui/status-badge";
import { Skeleton } from "@/presentation/components/ui/skeleton";

export type RiwayatTimTampilan =
  | { keadaan: "memuat" }
  | { keadaan: "galat" }
  | { keadaan: "ok"; baris: RiwayatTimBaris[]; sinkronTerakhir: Date | null };

// UTC: tanggal dari Kinara tanpa jam, jangan bergeser oleh zona server.
const fmt = (d: Date) =>
  new Intl.DateTimeFormat("id-ID", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" }).format(d);
const fmtWaktu = (d: Date) =>
  new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Makassar" }).format(d);

/** Tampilan murni panel: status dan asal data selalu berupa teks, bukan warna. */
export function RiwayatTimView(props: RiwayatTimTampilan) {
  return (
    <SectionCard title="Riwayat Tim" icon={<History className="h-4 w-4" />}>
      <div data-testid="riwayat-tim">
        {props.keadaan === "memuat" && (
          <div role="status" aria-label="Memuat riwayat tim" className="space-y-2">
            <Skeleton className="h-6 w-full" />
            <Skeleton className="h-6 w-full" />
          </div>
        )}
        {props.keadaan === "galat" && (
          <p role="alert" className="text-sm text-destructive animate-in fade-in-0 duration-200 ease-out">
            Riwayat tim tidak dapat dimuat. Muat ulang halaman, atau hubungi administrator bila berlanjut.
          </p>
        )}
        {props.keadaan === "ok" && <Isi baris={props.baris} sinkronTerakhir={props.sinkronTerakhir} />}
      </div>
    </SectionCard>
  );
}

function Isi({ baris, sinkronTerakhir }: { baris: RiwayatTimBaris[]; sinkronTerakhir: Date | null }) {
  return (
    // Skeleton → konten: fade, bukan potongan keras (T7).
    <div className="space-y-3 animate-in fade-in-0 duration-200 ease-out">
      <p className="text-xs text-content-tertiary">
        Sinkron terakhir: {sinkronTerakhir ? fmtWaktu(sinkronTerakhir) : "belum pernah"}
      </p>
      {baris.length === 0 ? (
        <p className="text-sm text-content-tertiary">Belum ada riwayat tim untuk pegawai ini.</p>
      ) : (
        // Daftar kartu, bukan tabel: sembilan kolom memaksa scroll horizontal yang tidak bisa difokus papan ketik.
        <ul className="divide-y divide-border">
          {baris.map((b) => (
            <li key={b.id} className="py-3 first:pt-0 last:pb-0">
              <p className="text-sm font-semibold text-content-primary">{b.timNama}</p>
              <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-2 text-sm md:grid-cols-4">
                <Item label="Satker">{b.satker ?? "-"}</Item>
                <Item label="Periode kinerja">
                  {b.periode ?? "-"}
                  {b.periodeMulai && b.periodeSelesai && (
                    <span className="block text-xs text-content-secondary">{fmt(b.periodeMulai)} – {fmt(b.periodeSelesai)}</span>
                  )}
                </Item>
                <Item label="Peran">{b.isKetua ? "Ketua" : "Anggota"}</Item>
                <Item label="Mulai">{fmt(b.tanggalMulai)}</Item>
                <Item label="Selesai">{b.tanggalSelesai ? fmt(b.tanggalSelesai) : "-"}</Item>
                <Item label="Status lapangan"><StatusBadge variant="outline">{b.status}</StatusBadge></Item>
                <Item label="Asal data"><StatusBadge variant="outline">{b.sumber}</StatusBadge></Item>
                {b.catatan && <Item label="Catatan">{b.catatan}</Item>}
              </dl>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Item({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-content-tertiary">{label}</dt>
      <dd className="mt-0.5 text-content-primary">{children}</dd>
    </div>
  );
}
