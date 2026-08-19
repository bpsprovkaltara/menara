"use client";

import { JenisRencana } from "@/generated/prisma/enums";
import { Button, Card, EmptyState } from "@bpsprovkaltara/design-system";
import { RencanaFormDrawer, type RencanaFormOptions } from "./rencana-form-drawer";

export interface SaranPromosiRow {
  pegawaiId: string;
  namaLengkap: string;
  nip: string;
  jenjangSekarangNama: string;
  jenjangTujuanNama: string;
  tahunPerkiraan: number;
  formasiTujuanId: string | null;
  keterangan: string[];
}

/**
 * Panel saran promosi (Stage 4, ADR 2026-08-03). Read-only oleh dirinya
 * sendiri — "Buat rencana" hanya membuka form rencana yang sudah ada dengan
 * nilai terisi; pengguna tetap harus menekan simpan.
 */
export function SaranPromosiPanel({
  saran,
  formOptions,
  periodeId,
  tahunPeriode,
  periodeFinalized,
}: {
  saran: SaranPromosiRow[];
  /** null kalau sesi ini read-only (KEPALA) — tombol "Buat rencana" disembunyikan. */
  formOptions: RencanaFormOptions | null;
  periodeId: string;
  tahunPeriode: number;
  /** Periode ini sudah difinalisasi — tombol "Buat rencana" disembunyikan. */
  periodeFinalized: boolean;
}) {
  return (
    <Card className="space-y-4 rounded-2xl border-border-subtle p-6 shadow-elevation-1">
      <div>
        <h2 className="text-base font-semibold text-foreground">
          Saran Promosi dari Proyeksi PAK
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Diturunkan dari proyeksi kecukupan angka kredit (asumsi predikat SKP
          &ldquo;Baik&rdquo;). Ini <strong>bukan</strong> jaminan promosi — ketersediaan
          formasi, uji kompetensi, dan gerbang golongan tidak dimodelkan di sini.
        </p>
      </div>

      {saran.length === 0 ? (
        <EmptyState
          illustration="empty"
          title="Belum ada saran promosi"
          description="Tidak ada pegawai yang diproyeksikan cukup angka kredit untuk naik jenjang."
          compact
        />
      ) : (
        <ul className="divide-y divide-border-subtle">
          {saran.map((item) => (
            <li
              key={item.pegawaiId}
              className="flex flex-col gap-3 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
            >
              <div>
                <div className="font-medium text-foreground">{item.namaLengkap}</div>
                <div className="text-sm text-muted-foreground">
                  {item.jenjangSekarangNama} → {item.jenjangTujuanNama} · perkiraan{" "}
                  {item.tahunPerkiraan}
                </div>
                {item.keterangan.length > 0 && (
                  <div className="mt-1 text-xs text-warning">
                    {item.keterangan.join(" ")}
                  </div>
                )}
              </div>

              {formOptions && !periodeFinalized && (
                <RencanaFormDrawer
                  options={formOptions}
                  periodeId={periodeId}
                  tahunPeriode={tahunPeriode}
                  title="Buat Rencana Promosi"
                  description={`Prefill dari saran promosi ${item.namaLengkap}. Field bertanda * wajib.`}
                  initial={{
                    jenis: JenisRencana.PROMOSI,
                    pegawaiId: item.pegawaiId,
                    formasiJabatanId: item.formasiTujuanId ?? "",
                  }}
                  trigger={
                    <Button size="sm" variant="outline" className="shrink-0">
                      Buat rencana
                    </Button>
                  }
                />
              )}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
