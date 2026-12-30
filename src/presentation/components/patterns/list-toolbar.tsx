"use client";

import { useEffect, useEffectEvent, useState, type ReactNode } from "react";
import { ChevronDown, Search, SlidersHorizontal, X } from "lucide-react";
import { Button } from "@/presentation/components/ui/button";
import { Card } from "@/presentation/components/ui/card";
import { cn } from "@/presentation/lib/utils";
import { Input } from "@/presentation/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/presentation/components/ui/popover";

export interface ListToolbarActiveFilter {
  key: string;
  /** Teks badge, mis. "Status: PNS". */
  label: string;
  onRemove: () => void;
}

export interface ListToolbarSearch {
  label: string;
  placeholder?: string;
  /** Nilai dari URL. Perubahan dari luar (Reset, hapus badge) ikut tercermin di kotak. */
  defaultValue?: string;
  /** `live` true bila dipicu ketikan (debounce), false bila Enter. */
  onSubmit: (value: string, opts: { live: boolean }) => void;
  /**
   * Cari sambil mengetik: kirim setelah jeda singkat begitu isi ≥ 2 karakter
   * (atau dikosongkan). Enter tetap mengirim seketika.
   */
  live?: boolean;
}

/** Ambang & jeda pencarian langsung: 1 karakter terlalu lebar untuk daftar ratusan baris. */
export const CARI_LANGSUNG_MIN_KARAKTER = 2;
export const CARI_LANGSUNG_JEDA_MS = 350;

/** Kirim pencarian langsung? Hanya bila isi berubah dari kiriman terakhir dan cukup panjang (atau dikosongkan). */
export function harusCariLangsung(kata: string, terkirim: string): boolean {
  const v = kata.trim();
  return v !== terkirim && (v.length === 0 || v.length >= CARI_LANGSUNG_MIN_KARAKTER);
}

/**
 * Kotak cari toolbar. Selama kotak difokus, isi ketikan tidak ditimpa oleh
 * URL yang baru tiba (hasil kiriman sendiri yang tertinggal satu-dua huruf);
 * di luar fokus, kotak mengikuti URL. Karena itu pemanggil yang memakai
 * `live` tidak boleh me-remount toolbar lewat `key={search}`: fokus hilang.
 */
function KotakCari({ label, placeholder, defaultValue = "", onSubmit, live = false }: ListToolbarSearch) {
  const [kata, setKata] = useState(defaultValue);
  const [fokus, setFokus] = useState(false);
  const [nilaiUrl, setNilaiUrl] = useState(defaultValue);
  const [terkirim, setTerkirim] = useState(defaultValue);

  if (defaultValue !== nilaiUrl) {
    setNilaiUrl(defaultValue);
    if (!fokus) {
      setKata(defaultValue);
      setTerkirim(defaultValue);
    }
  }

  const kirimLangsung = useEffectEvent((v: string) => {
    setTerkirim(v);
    onSubmit(v, { live: true });
  });

  const v = kata.trim();
  const perluKirim = live && harusCariLangsung(kata, terkirim);

  useEffect(() => {
    if (!perluKirim) return;
    const t = setTimeout(() => kirimLangsung(v), CARI_LANGSUNG_JEDA_MS);
    return () => clearTimeout(t);
  }, [perluKirim, v]);

  return (
    <form
      role="search"
      className="relative min-w-48 flex-1"
      onSubmit={(e) => {
        e.preventDefault();
        setTerkirim(v);
        onSubmit(v, { live: false });
      }}
    >
      <Search
        aria-hidden
        className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
      />
      <Input
        type="search"
        aria-label={label}
        placeholder={placeholder}
        value={kata}
        onChange={(e) => setKata(e.target.value)}
        onFocus={() => setFokus(true)}
        onBlur={() => setFokus(false)}
        className="h-8 pl-9"
      />
    </form>
  );
}

/**
 * Kartu filter daftar (DESIGN.md › List toolbar), berdiri sendiri di atas
 * kartu tabel: baris chip cakupan yang bisa digeser; baris kedua pencarian
 * yang melebar + tombol Filter (popover) + aksi halaman; baris tipis berisi
 * ringkasan, filter aktif sebagai badge yang bisa dihapus, dan Reset.
 *
 * Kandidat pola registry design system; sampai masuk ke sana, ini salinan app.
 */
export function ListToolbar({
  chips,
  search,
  filters,
  activeFilters = [],
  onReset,
  summary,
  actions,
  rapat = false,
}: {
  /** Deret chip cakupan (mis. SatkerFilterChips `nowrap`); digeser horizontal. */
  chips?: ReactNode;
  search?: ListToolbarSearch;
  /** Isi popover Filter; tombol Filter hanya tampil bila ada. */
  filters?: ReactNode;
  activeFilters?: ListToolbarActiveFilter[];
  /** Isi hanya saat ada filter aktif (termasuk chip); tombol Reset mengikutinya. */
  onReset?: () => void;
  /** Teks ringkas di baris kedua, mis. "412 pegawai". */
  summary?: ReactNode;
  /** Aksi halaman (mis. Tambah) di kanan baris pencarian. */
  actions?: ReactNode;
  /**
   * Satu baris rapat untuk halaman ringkasan yang hanya punya chip, ringkasan,
   * dan aksi (tanpa pencarian/filter): chip di kiri, ringkasan di tengah, aksi
   * di kanan. Diabaikan bila ada `search`, `filters`, atau filter aktif.
   */
  rapat?: boolean;
}) {
  const jumlahAktif = activeFilters.length;

  if (rapat && !search && !filters && jumlahAktif === 0 && !onReset) {
    return (
      <Card
        variant="surface"
        className="flex flex-wrap items-center gap-x-6 gap-y-2 px-4 py-2.5 sm:px-5"
      >
        {chips ? (
          <div className="min-w-0 max-w-full overflow-x-auto [scrollbar-width:none]">{chips}</div>
        ) : null}
        {summary ? (
          <span className="text-xs tabular-nums text-content-tertiary">{summary}</span>
        ) : null}
        {actions ? (
          <div className="ml-auto flex shrink-0 flex-wrap items-center gap-2">{actions}</div>
        ) : null}
      </Card>
    );
  }

  const adaBarisAtas = Boolean(chips || search || filters || actions);

  return (
    <Card variant="surface" className="space-y-3 p-4 sm:px-5">
      {chips ? (
        // Pudar di tepi kanan menandakan masih ada chip; pr-6 menjaga chip
        // terakhir tetap utuh bila tidak ada yang tersembunyi.
        <div className="overflow-x-auto pr-6 [mask-image:linear-gradient(to_right,black_calc(100%-24px),transparent)] [scrollbar-width:none]">
          {chips}
        </div>
      ) : null}
      {search || filters || actions ? (
      <div className="flex flex-wrap items-center gap-2">
        {search ? <KotakCari {...search} /> : null}
        {filters ? (
          <Popover>
            <PopoverTrigger asChild>
              <Button
                type="button"
                size="sm"
                variant={jumlahAktif > 0 ? "secondary" : "outline"}
                className="w-full justify-between sm:w-44"
              >
                <span className="inline-flex items-center gap-1.5">
                  <SlidersHorizontal aria-hidden />
                  Filter{jumlahAktif > 0 ? ` (${jumlahAktif})` : ""}
                </span>
                <ChevronDown aria-hidden className="text-muted-foreground" />
              </Button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-72 space-y-3">
              {filters}
            </PopoverContent>
          </Popover>
        ) : null}
        {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
      </div>
      ) : null}
      {summary || jumlahAktif > 0 || onReset ? (
        <div
          className={cn(
            "flex flex-wrap items-center gap-2 text-xs text-content-tertiary",
            adaBarisAtas && "border-t border-border-subtle pt-3",
          )}
        >
          {summary ? <span className="tabular-nums">{summary}</span> : null}
          {activeFilters.map((f) => (
            <span
              key={f.key}
              className="inline-flex items-center gap-1 rounded-full bg-brand-primary/10 py-0.5 pl-2.5 pr-1 font-medium text-content-primary"
            >
              {f.label}
              <button
                type="button"
                onClick={f.onRemove}
                aria-label={`Hapus filter ${f.label}`}
                className="inline-flex size-5 items-center justify-center rounded-full hover:bg-brand-primary/15 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand-primary"
              >
                <X aria-hidden className="size-3" />
              </button>
            </span>
          ))}
          {onReset ? (
            <Button type="button" size="xs" variant="ghost" onClick={onReset}>
              Reset
            </Button>
          ) : null}
        </div>
      ) : null}
    </Card>
  );
}
