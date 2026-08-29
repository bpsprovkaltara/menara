import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { cn } from "@bpsprovkaltara/design-system";
import { SelisihBadge } from "@/components/ui/selisih-badge";
import type { RantaiRekonsiliasi, RantaiLuruh } from "./abk-presenters";

/**
 * Rantai rekonsiliasi ABK: dari kepala pegawai aktif sampai kursi formasi yang
 * benar-benar terisi, dengan tiap kebocoran di antara tahap sebagai antrean
 * kerja yang bisa diklik ke Peta Jabatan yang sudah terfilter.
 *
 * Server Component — tanpa motion. Dirender sebagai anak `SectionCard`, jadi
 * tidak menambah chrome kartu sendiri (bukan kartu-dalam-kartu); pemisah antar
 * bagian adalah hairline.
 */

function drillHref(status: RantaiLuruh["status"], tahun: number | null): string {
  const params = new URLSearchParams({ status });
  if (tahun != null) params.set("tahun", String(tahun));
  return `/perencanaan/peta-jabatan?${params.toString()}`;
}

function LuruhChip({
  luruh,
  tahun,
}: {
  luruh: RantaiLuruh;
  tahun: number | null;
}) {
  const isi = (
    <>
      <span className="text-content-secondary">{luruh.label}</span>
      <span className="font-semibold tabular-nums text-content-primary">
        {luruh.nilai}
      </span>
    </>
  );

  if (luruh.nilai === 0) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-md border border-border-subtle px-2 py-1 text-xs text-content-tertiary">
        <span>{luruh.label}</span>
        <span className="tabular-nums">0</span>
      </span>
    );
  }

  return (
    <Link
      href={drillHref(luruh.status, tahun)}
      className="group inline-flex items-center gap-1.5 rounded-md border border-border-subtle px-2 py-1 text-xs transition-colors hover:bg-surface-sunken focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
    >
      {isi}
      <ChevronRight className="h-3.5 w-3.5 text-content-tertiary transition-colors group-hover:text-content-secondary" />
    </Link>
  );
}

function Konektor({
  luruh,
  tahun,
}: {
  luruh: RantaiLuruh[];
  tahun: number | null;
}) {
  const turun = luruh.reduce((s, l) => s + l.nilai, 0);
  return (
    <div className="flex flex-col gap-2 py-2 sm:flex-row sm:items-start sm:gap-3 sm:pl-[9.5rem]">
      <span className="inline-flex shrink-0 items-center gap-1.5 text-xs text-content-tertiary">
        <span aria-hidden className="h-3 w-px bg-border-strong" />
        <span className="tabular-nums">
          {turun > 0 ? `-${turun}` : "0"} lepas
        </span>
      </span>
      <div className="flex flex-wrap gap-1.5">
        {luruh.map((l) => (
          <LuruhChip key={l.status} luruh={l} tahun={tahun} />
        ))}
      </div>
    </div>
  );
}

function Tahap({
  label,
  nilai,
  lebarPersen,
  penuh,
}: {
  label: string;
  nilai: number;
  lebarPersen: number;
  penuh: boolean;
}) {
  return (
    <div className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1.5 sm:grid-cols-[9.5rem_1fr_auto]">
      <span className="order-1 text-sm text-content-secondary">{label}</span>
      <span className="order-2 text-right text-sm font-semibold tabular-nums text-content-primary sm:order-3">
        {nilai}
      </span>
      <div className="order-3 col-span-2 h-2 overflow-hidden rounded-full bg-surface-sunken sm:order-2 sm:col-span-1 sm:h-2.5">
        <div
          className={cn(
            "h-full rounded-full",
            penuh ? "bg-brand-primary" : "bg-brand-primary/70",
            // Tahap dengan nilai > 0 tapi persentase mungil tetap harus terbaca
            // sebagai "ada isinya", bukan bar kosong yang tampak rusak.
            lebarPersen > 0 && "min-w-[3px]",
          )}
          style={{ width: `${lebarPersen}%` }}
        />
      </div>
    </div>
  );
}

export function RantaiRekonsiliasiView({
  rantai,
  tahun,
}: {
  rantai: RantaiRekonsiliasi;
  tahun: number | null;
}) {
  const { tahap, luruh, kebutuhan, gapSatker, gapFormasi } = rantai;
  const puncak = Math.max(1, tahap[0]?.nilai ?? 0);
  const luruhAktifTersedia = luruh.filter((l) => l.antara === "aktif-tersedia");
  const luruhTersediaTerpetakan = luruh.filter(
    (l) => l.antara === "tersedia-terpetakan",
  );

  return (
    <div>
      <div className="space-y-1.5">
        <Tahap
          label={tahap[0]!.label}
          nilai={tahap[0]!.nilai}
          lebarPersen={(tahap[0]!.nilai / puncak) * 100}
          penuh
        />
        <Konektor luruh={luruhAktifTersedia} tahun={tahun} />
        <Tahap
          label={tahap[1]!.label}
          nilai={tahap[1]!.nilai}
          lebarPersen={(tahap[1]!.nilai / puncak) * 100}
          penuh={false}
        />
        <Konektor luruh={luruhTersediaTerpetakan} tahun={tahun} />
        <Tahap
          label={tahap[2]!.label}
          nilai={tahap[2]!.nilai}
          lebarPersen={(tahap[2]!.nilai / puncak) * 100}
          penuh={false}
        />
      </div>

      <dl className="mt-5 flex flex-wrap gap-x-6 gap-y-1 border-t border-border-subtle pt-4">
        <div>
          <dt className="text-xs text-content-tertiary">Kebutuhan formasi</dt>
          <dd className="text-sm font-semibold tabular-nums text-content-primary">
            {kebutuhan}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-content-tertiary">Gap tingkat satker</dt>
          <dd className="mt-0.5">
            <SelisihBadge selisih={gapSatker} />
          </dd>
        </div>
        <div>
          <dt className="text-xs text-content-tertiary">Gap tingkat formasi</dt>
          <dd className="mt-0.5">
            <SelisihBadge selisih={gapFormasi} />
          </dd>
        </div>
      </dl>
    </div>
  );
}
