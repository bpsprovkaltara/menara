import { JenisRencana } from "@/generated/prisma/enums";
import { Card, EmptyState } from "@bpsprovkaltara/design-system";
import { RencanaFormDrawer, type RencanaFormOptions } from "../rencana-form-drawer";
import { RencanaRowActions } from "../rencana-row-actions";

export interface PengadaanRow {
  id: string;
  jumlah: number;
  catatan: string | null;
  tanggalEfektif: Date | null;
  realisasiPada: Date | null;
  formasiJabatanId: string;
  formasiNama: string;
  satkerNama: string;
}

/**
 * Rencana "Pengadaan" (`PEGAWAI_BARU`) tidak melekat ke pegawai manapun
 * (`pegawaiId` null by design — orangnya belum ada di sistem), jadi tidak
 * bisa masuk baris tabel pegawai-sentris. Bagian terpisah kecil ini
 * menampungnya.
 */
export function RencanaPengadaanSection({
  rows,
  formOptions,
  periodeId,
  tahunPeriode,
  periodeFinalized,
}: {
  rows: PengadaanRow[];
  formOptions: RencanaFormOptions | null;
  periodeId: string;
  tahunPeriode: number;
  periodeFinalized: boolean;
}) {
  return (
    <Card className="space-y-4 rounded-2xl border-border-subtle p-6 shadow-elevation-1">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-foreground">Rencana Pengadaan</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Slot pegawai baru yang direncanakan — belum ada orangnya di sistem.
          </p>
        </div>
        {formOptions && !periodeFinalized && (
          <RencanaFormDrawer
            options={formOptions}
            periodeId={periodeId}
            tahunPeriode={tahunPeriode}
            title="Tambah Rencana Pengadaan"
            description="Slot pegawai baru untuk formasi tertentu. Field bertanda * wajib."
            initial={{ jenis: JenisRencana.PEGAWAI_BARU }}
          />
        )}
      </div>

      {rows.length === 0 ? (
        <EmptyState
          illustration="empty"
          title="Belum ada rencana pengadaan"
          description="Tambah rencana pengadaan lewat tombol di atas bila ada slot pegawai baru yang direncanakan."
          compact
        />
      ) : (
        <ul className="divide-y divide-border-subtle">
          {rows.map((r) => (
            <li
              key={r.id}
              className="flex flex-col gap-3 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
            >
              <div>
                <div className="font-medium text-foreground">
                  {r.formasiNama} <span className="text-muted-foreground">({r.jumlah})</span>
                </div>
                <div className="text-sm text-muted-foreground">{r.satkerNama}</div>
                {r.catatan && (
                  <div className="mt-1 text-xs text-muted-foreground">{r.catatan}</div>
                )}
              </div>
              <RencanaRowActions
                id={r.id}
                jenis={JenisRencana.PEGAWAI_BARU}
                ringkasan={`Pengadaan — ${r.formasiNama} (${r.jumlah})`}
                sudahTerealisasi={r.realisasiPada !== null}
                periodeFinalized={periodeFinalized}
                defaults={{
                  jumlah: r.jumlah,
                  tanggalEfektif: r.tanggalEfektif
                    ? r.tanggalEfektif.toISOString().slice(0, 10)
                    : "",
                  catatan: r.catatan ?? "",
                }}
              />
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
