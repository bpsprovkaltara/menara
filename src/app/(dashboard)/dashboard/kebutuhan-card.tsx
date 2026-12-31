"use client";

import Link from "next/link";
import { SelisihBadge } from "@/presentation/components/app/selisih-badge";
import { Card } from "@/presentation/components/ui/card";
import { cn } from "@/presentation/lib/utils";
import {
  persen,
  susunKebutuhan,
  susunKursi,
  type KebutuhanSatker,
  type Kursi,
} from "./dashboard-presenters";

const KURSI: Array<{ kode: Kursi; label: string; className: string }> = [
  { kode: "terpetakan", label: "Terpetakan", className: "bg-[hsl(var(--data-blue-800))]" },
  { kode: "konflik", label: "Konflik", className: "bg-[hsl(var(--chart-2))]" },
  { kode: "belumDipetakan", label: "Belum dipetakan", className: "bg-[hsl(var(--data-blue-300))]" },
  {
    kode: "kurang",
    label: "Masih kurang",
    className: "bg-[hsl(var(--chart-4)/0.14)] shadow-[inset_0_0_0_1px_hsl(var(--chart-4))]",
  },
  { kode: "kelebihan", label: "Kelebihan", className: "bg-[hsl(var(--chart-3))]" },
];
const KELAS_KURSI = Object.fromEntries(KURSI.map((k) => [k.kode, k.className])) as Record<Kursi, string>;

const KOLOM_BARIS =
  "grid w-full grid-cols-[minmax(0,1fr)_4rem_3rem] items-center gap-x-3 gap-y-1.5 sm:grid-cols-[5.25rem_minmax(0,1fr)_4rem_3rem]";

function Baris({
  satker,
  kolom,
  dipilih,
  onPilih,
}: {
  satker: KebutuhanSatker;
  kolom: number;
  dipilih: boolean;
  onPilih: (id: string | null) => void;
}) {
  return (
    <li>
      <button
        type="button"
        aria-pressed={dipilih}
        onClick={() => onPilih(dipilih ? null : satker.satkerId)}
        className={cn(
          KOLOM_BARIS,
          "-mx-3 min-h-[38px] w-[calc(100%+1.5rem)] rounded-lg px-3 py-1.5 text-left text-sm outline-none hover:bg-surface-sunken focus-visible:ring-2 focus-visible:ring-ring",
          dipilih && "bg-[hsl(var(--data-blue-100))] hover:bg-[hsl(var(--data-blue-100))]",
        )}
      >
        <span className={cn("truncate font-medium", (satker.provinsi || dipilih) && "font-semibold")}>
          {satker.nama}
        </span>
        <span
          aria-hidden
          className="grid max-w-[640px] gap-x-0.5 gap-y-[3px] max-sm:order-last max-sm:col-span-3"
          style={{ gridTemplateColumns: `repeat(${kolom}, minmax(0, 1fr))` }}
        >
          {susunKursi(satker).map((kode, i) => (
            <span key={i} className={cn("h-4 rounded-[1.5px] min-[106.25rem]:h-5", KELAS_KURSI[kode])} />
          ))}
        </span>
        <span className="text-right tabular-nums text-content-secondary">
          <b className="font-semibold text-content-primary">{satker.tersedia}</b>
          <span className="sr-only"> pegawai dari kebutuhan </span>
          <span aria-hidden> / </span>
          {satker.kebutuhan}
        </span>
        <SelisihBadge selisih={satker.kebutuhan - satker.tersedia} className="justify-self-end" />
      </button>
    </li>
  );
}

/**
 * Kebutuhan ABK per satker. Provinsi dan kabupaten/kota beda tingkat, jadi
 * tidak diurutkan dalam satu daftar.
 */
export function KebutuhanCard({
  baris,
  satkerId,
  onPilih,
  tahunAbk,
  href,
}: {
  baris: KebutuhanSatker[];
  satkerId: string | null;
  onPilih: (id: string | null) => void;
  tahunAbk: number | null;
  href: string;
}) {
  const { provinsi, kabkota, kolom, kalimat } = susunKebutuhan(baris, satkerId);
  const terendah = [...kabkota]
    .filter((b) => b.tersedia < b.kebutuhan)
    .sort((a, b) => a.tersedia / a.kebutuhan - b.tersedia / b.kebutuhan)[0];
  const tampil = (daftar: KebutuhanSatker[]) =>
    daftar.map((s) => (
      <Baris key={s.satkerId} satker={s} kolom={kolom} dipilih={s.satkerId === satkerId} onPilih={onPilih} />
    ));

  return (
    <Card variant="surface" className="p-4 sm:px-6 sm:py-5" role="region" aria-labelledby="dash-kebutuhan">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <h2 id="dash-kebutuhan" className="text-[15px] font-semibold">
          Kebutuhan pegawai{tahunAbk ? ` menurut ABK ${tahunAbk}` : " menurut ABK"}
        </h2>
        <Link
          href={href}
          className="rounded-sm text-[13px] font-semibold text-brand-primary underline decoration-[hsl(var(--data-blue-300))] underline-offset-[3px] hover:decoration-current focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Lihat rincian
        </Link>
      </div>
      {baris.length === 0 ? (
        <p className="mt-1 text-sm text-content-secondary">Belum ada data ABK di cakupan ini.</p>
      ) : (
        <>
          <p className="mt-0.5 text-[13px] text-content-secondary" aria-live="polite">
            {kalimat}
          </p>
          <div
            aria-hidden
            className={cn(KOLOM_BARIS, "mt-4 border-b border-border-subtle pb-1.5 text-xs text-content-secondary max-sm:hidden")}
          >
            <span className="whitespace-nowrap">Satuan kerja</span>
            <span>Satu kotak, satu kebutuhan</span>
            <span className="text-right">Tersedia</span>
            <span className="text-right">Selisih</span>
          </div>
          {provinsi.length > 0 && (
            <ul className="-mx-3 mt-3 rounded-xl bg-surface-sunken px-3 py-1.5">{tampil(provinsi)}</ul>
          )}
          {kabkota.length > 0 && (
            <>
              {provinsi.length > 0 && (
                <div className="mt-4 flex flex-wrap items-baseline gap-x-2.5 border-b border-border-subtle pb-1.5">
                  <h3 className="text-sm font-semibold">Kabupaten/Kota</h3>
                  {terendah && kabkota.length > 1 && (
                    <p className="text-[13px] text-content-secondary">
                      {terendah.nama} baru terpenuhi {persen(terendah.tersedia, terendah.kebutuhan)}%
                    </p>
                  )}
                </div>
              )}
              <ol className="mt-1">{tampil(kabkota)}</ol>
            </>
          )}
          <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-content-secondary">
            {KURSI.map((k) => (
              <li key={k.kode} className="flex items-center gap-1.5">
                <span aria-hidden className={cn("h-3 w-2 rounded-[2px]", k.className)} />
                {k.label}
              </li>
            ))}
          </ul>
        </>
      )}
    </Card>
  );
}
