"use client";

import { AnimatePresence, motion } from "motion/react";
import {
  Check,
  UserPlus,
  Send,
  ClipboardList,
  ArrowLeftRight,
  type LucideIcon,
} from "lucide-react";
import {
  Button,
  LinkButton,
  cn,
} from "@bpsprovkaltara/design-system";
import { DonutChart } from "@/components/charts/donut-chart";
import { useCountUp } from "@/shared/hooks/use-count-up";
import { STATUS_KEPEGAWAIAN_LABELS } from "@/shared/constants";
import { swapContent, staggerContainer, staggerItem, tapScale } from "@/shared/lib/motion";
import {
  labelSingkatSatker,
  hitungPemenuhan,
  hitungRataUsia,
  bandUsiaDominan,
  LABEL_BAND_USIA,
  type PemenuhanSlice,
  type SegmenPemenuhan,
} from "./dashboard-presenters";
import type { SatkerAgregat, SatkerInfo } from "@/core/use-cases/dashboard/RingkasanStatistikSDM";

// Urutan tetap 2×2 (baris 1: PNS, CPNS — baris 2: PPPK, PNS TB), bukan urutan
// kemunculan di data (Map bisa datang dalam urutan apa saja).
const STATUS_ORDER = ["PNS", "CPNS", "PPPK", "PNS_TB"] as const;

/** Kelas kartu bersama untuk kedua tile kolom tengah — dipertahankan dari v1. */
const KPI_TILE_CLASS =
  "rounded-xl border border-[hsl(var(--warm-cream))]/20 bg-white/5 px-4 py-2";

/**
 * Warna tiap kode segmen bar pemenuhan — dipakai bar dan legenda. Diketik ke
 * `SegmenPemenuhan["kode"]` supaya penambahan kode segmen baru gagal di
 * type-check, bukan diam-diam merender segmen tanpa warna.
 */
const WARNA_SEGMEN_PEMENUHAN: Record<SegmenPemenuhan["kode"], string> = {
  terpetakan: "hsl(var(--warm-accent))",
  belumDipetakan: "hsl(var(--warm-cream))",
  konflik: "hsl(var(--warm-cream) / 0.45)",
};

/**
 * Tile "Pemenuhan jabatan": bar horizontal bertumpuk (terpetakan / belum
 * dipetakan / konflik dari ABK), sisa track = gap tak berlabel (lihat
 * `SelisihTile` untuk angka gap itu). Ring donut dibuang di iterasi ini —
 * cuma menyampaikan satu rasio, menyembunyikan kualitas pemetaan di baliknya.
 */
function PemenuhanTile({
  pemenuhan,
  tahunAbk,
}: {
  pemenuhan: PemenuhanSlice | null;
  tahunAbk: number | null;
}) {
  const hasil = hitungPemenuhan(pemenuhan);
  const persenDisplay = useCountUp(hasil?.persen ?? 0);

  return (
    <div className={cn(KPI_TILE_CLASS, "flex flex-col gap-1.5")}>
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-[11px] font-medium leading-tight text-[hsl(var(--warm-fg))]">
          Pemenuhan jabatan
        </p>
        <p className="font-mono text-sm font-semibold tabular-nums text-[hsl(var(--warm-fg))]">
          {hasil ? `${persenDisplay}%` : "—"}
        </p>
      </div>

      {/* Legenda di bawah membawa seluruh angka secara semantik, jadi bar
          murni dekoratif — aria-hidden, bukan role="img" + aria-label
          (pola itu di kolom kanan mengumumkan angka dua kali). */}
      <div
        className="flex h-2.5 w-full overflow-hidden rounded-full bg-white/10"
        aria-hidden="true"
      >
        {hasil?.segmen.map((s, i) => (
          <div
            key={s.kode}
            className={cn(
              "h-full min-w-[2px] transition-[width] duration-500 ease-out motion-reduce:transition-none",
              // --warm-accent vs --warm-cream ≈ 1.57:1 (WCAG relative luminance),
              // jauh di bawah 3:1 — pembatas garis wajib supaya batas segmen
              // tetap terbaca tanpa bergantung pada beda warna semata.
              i > 0 && "border-l border-[hsl(var(--warm-950))]/30",
            )}
            style={{ width: `${s.lebar}%`, backgroundColor: WARNA_SEGMEN_PEMENUHAN[s.kode] }}
          />
        ))}
      </div>

      {hasil ? (
        <>
          <ul className="space-y-0.5">
            {hasil.segmen.map((s) => (
              <li
                key={s.kode}
                className="flex items-center gap-1.5 text-[11px] leading-tight text-[hsl(var(--warm-fg-muted))]"
              >
                <span
                  className="h-1.5 w-1.5 shrink-0 rounded-full"
                  style={{ backgroundColor: WARNA_SEGMEN_PEMENUHAN[s.kode] }}
                />
                <span className="flex-1">{s.label}</span>
                <span className="font-mono tabular-nums text-[hsl(var(--warm-fg))]">{s.jumlah}</span>
              </li>
            ))}
          </ul>
          <p className="text-[11px] leading-tight text-[hsl(var(--warm-fg-muted))]">
            ABK {tahunAbk} · kebutuhan {pemenuhan!.kebutuhan}
          </p>
        </>
      ) : (
        <p className="text-[11px] leading-tight text-[hsl(var(--warm-fg-muted))]">
          Belum ada data ABK
        </p>
      )}
    </div>
  );
}

/**
 * Tile "Kekurangan/kelebihan pegawai": pemegang tunggal angka gap (net,
 * `kebutuhan − tersedia` pada slice yang sama dengan bar di atasnya) supaya
 * tidak tercetak dua kali berdekatan dengan legenda `PemenuhanTile`.
 */
function SelisihTile({ pemenuhan }: { pemenuhan: PemenuhanSlice | null }) {
  const hasil = hitungPemenuhan(pemenuhan);
  const angka = hasil ? (hasil.kekurangan > 0 ? hasil.kekurangan : hasil.kelebihan) : 0;
  const angkaDisplay = useCountUp(angka);
  const label = !hasil
    ? "Belum ada data ABK"
    : hasil.kekurangan > 0
      ? "Kekurangan pegawai"
      : hasil.kelebihan > 0
        ? "Kelebihan pegawai"
        : "Kebutuhan terpenuhi";

  return (
    <div className={KPI_TILE_CLASS}>
      <div className="flex items-baseline gap-2">
        <p className="font-mono text-2xl font-semibold tabular-nums text-[hsl(var(--warm-fg))]">
          {hasil ? angkaDisplay : "—"}
        </p>
        {/* Label teks membedakan kurang/lebih, bukan cuma warna. */}
        <p className="text-[11px] font-medium leading-tight text-[hsl(var(--warm-fg))]">{label}</p>
      </div>
      {hasil && (
        <p className="text-[11px] leading-tight text-[hsl(var(--warm-fg-muted))]">
          kebutuhan {pemenuhan!.kebutuhan} − tersedia {pemenuhan!.tersedia}
        </p>
      )}
    </div>
  );
}

/** Tile "Rata-rata usia": angka + histogram 4 band, band aktif disorot. */
function UsiaTile({ perUsiaGender }: { perUsiaGender: SatkerAgregat["perUsiaGender"] }) {
  const rataUsia = hitungRataUsia(perUsiaGender);
  const rataUsiaDisplay = useCountUp(rataUsia ?? 0);
  const bandAktif = bandUsiaDominan(perUsiaGender, rataUsia);
  const maxBand = Math.max(1, ...perUsiaGender.map((u) => u.lk + u.pr));
  const ariaLabel = `Sebaran usia: ${perUsiaGender
    .map((u) => `${u.kelompok} ${u.lk + u.pr} orang`)
    .join(", ")}${rataUsia !== null ? `, rata-rata ${rataUsia} tahun` : ""}`;

  return (
    <div className={KPI_TILE_CLASS}>
      <div className="flex items-center justify-between gap-3">
        <p className="font-mono text-2xl font-semibold tabular-nums text-[hsl(var(--warm-fg))]">
          {rataUsia === null ? "—" : rataUsiaDisplay}
          {rataUsia !== null && (
            <span className="ml-0.5 text-sm font-normal text-[hsl(var(--warm-fg-muted))]">th</span>
          )}
        </p>
        {/* Label sumbu wajib: tanpa itu pembaca awas hanya melihat empat bar
            tanpa identitas, dan sorotan band rata-rata jadi tak bermakna. */}
        <div className="flex items-end gap-1.5" role="img" aria-label={ariaLabel}>
          {perUsiaGender.map((u, i) => (
            <div key={u.kelompok} className="flex flex-col items-center gap-1">
              <div className="flex h-6 w-5 items-end overflow-hidden rounded-sm bg-white/10">
                <div
                  className={cn(
                    "w-full bg-[hsl(var(--warm-accent))] transition-[height] duration-500 ease-out motion-reduce:transition-none",
                    i === bandAktif ? "opacity-100" : "opacity-50",
                  )}
                  style={{ height: `${((u.lk + u.pr) / maxBand) * 100}%` }}
                />
              </div>
              <span className="text-[10px] leading-none text-[hsl(var(--warm-fg-muted))]">
                {LABEL_BAND_USIA[u.kelompok] ?? u.kelompok}
              </span>
            </div>
          ))}
        </div>
      </div>
      <p className="text-[11px] leading-tight text-[hsl(var(--warm-fg-muted))]">Rata-rata usia</p>
    </div>
  );
}

// Didefinisikan di modul client (LucideIcon tidak bisa diserialisasi
// server→client) — page hanya mengirim flag showQuickActions. Rute Master
// Unit Kerja belum punya halaman — diganti Mutasi Pegawai.
const QUICK_ACTIONS: { label: string; href: string; icon: LucideIcon }[] = [
  { label: "Kelola Pegawai", href: "/pegawai", icon: UserPlus },
  { label: "Usulan KP", href: "/kenaikan-pangkat/usulan", icon: Send },
  { label: "Rekap ABK", href: "/perencanaan", icon: ClipboardList },
  { label: "Mutasi Pegawai", href: "/mutasi/pegawai", icon: ArrowLeftRight },
];

function SatkerChip({
  selected,
  onClick,
  children,
  accessibleName,
}: {
  selected: boolean;
  onClick: () => void;
  children: React.ReactNode;
  accessibleName: string;
}) {
  return (
    <Button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      aria-label={accessibleName}
      variant={selected ? "default" : "outline"}
      iconLeft={selected ? <Check className="h-4 w-4" /> : undefined}
      className={cn(
        "min-h-11 shrink-0 rounded-full border px-3 text-xs font-semibold focus-visible:ring-2 focus-visible:ring-[hsl(var(--warm-accent))] focus-visible:ring-offset-2 focus-visible:ring-offset-[hsl(var(--warm-900))] sm:px-4",
        selected
          ? "border-[hsl(var(--warm-accent))] bg-[hsl(var(--warm-accent))] text-[hsl(var(--warm-950))] hover:bg-[hsl(var(--warm-accent))]/90 active:bg-[hsl(var(--warm-accent))]/80"
          : "border-[hsl(var(--warm-cream))]/70 bg-transparent text-[hsl(var(--warm-fg))] hover:border-[hsl(var(--warm-cream))] hover:bg-[hsl(var(--warm-cream))]/10 active:bg-[hsl(var(--warm-cream))]/20"
      )}
    >
      {children}
    </Button>
  );
}

/**
 * Hero band: "Saya melihat apa?" — konteks satker ditetapkan di satu tempat
 * (chips), semua section di bawah mengikuti pilihan ini. Gradient warm
 * (espresso→terracotta) menggantikan navy v1 — teks/ikon pakai token
 * --warm-fg (cream, ±11:1 di atas --warm-900) untuk kontras AA/AAA. Status
 * Kepegawaian pindah ke sini (padat, 2×2) menggantikan kartu SegmentedBar
 * v1 yang menyisakan banyak ruang kosong.
 */
export function DashboardHero({
  sapaan,
  namaUser,
  satkerList,
  satkerId,
  onSelectSatker,
  agregat,
  pemenuhan,
  tahunAbk,
  showQuickActions,
}: {
  sapaan: string;
  namaUser: string;
  satkerList: SatkerInfo[];
  satkerId: string | null;
  onSelectSatker: (id: string | null) => void;
  agregat: SatkerAgregat;
  pemenuhan: PemenuhanSlice | null;
  tahunAbk: number | null;
  showQuickActions?: boolean;
}) {
  const totalDisplay = useCountUp(agregat.total);
  const lk = agregat.perJenisKelamin.find((k) => k.kode === "LK")?.jumlah ?? 0;
  const pr = agregat.perJenisKelamin.find((k) => k.kode === "PR")?.jumlah ?? 0;
  const totalGender = Math.max(1, lk + pr);

  const statusByKode = new Map(agregat.perStatusKepegawaian.map((s) => [s.kode, s.jumlah]));
  const sliceKey = satkerId ?? "kaltara";
  // Skala bar status kepegawaian: tiap status bar independen (bukan share
  // kumulatif) supaya kategori kecil (PPPK, PNS TB) tetap terbaca meski PNS
  // dominan. statusMax = bar terpanjang, statusTotal = denominator persen.
  const statusMax = Math.max(1, ...STATUS_ORDER.map((k) => statusByKode.get(k) ?? 0));
  const statusTotal = Math.max(1, [...statusByKode.values()].reduce((a, b) => a + b, 0));

  return (
    <div className="overflow-hidden rounded-2xl bg-gradient-to-br from-[hsl(var(--warm-950))] via-[hsl(var(--warm-900))] to-[hsl(var(--warm-800))] p-6 text-[hsl(var(--warm-fg))] shadow-elevation-2 sm:p-8">
      <div>
        <p className="text-sm text-[hsl(var(--warm-fg-muted))]">{sapaan},</p>
        {/* Warna eksplisit: base rule DS `:where(h1..h6){color:content-primary}`
            mengalahkan inheritance dari parent, bukan cuma mewarisi. */}
        <h1 className="font-display text-2xl font-semibold text-[hsl(var(--warm-fg))] sm:text-3xl">
          {namaUser}
        </h1>
      </div>

      <fieldset className="mt-5 min-w-0">
        <legend className="mb-2 text-xs font-semibold uppercase tracking-wide text-[hsl(var(--warm-fg-muted))]">
          Cakupan data
        </legend>
        <div className="flex min-w-0 flex-wrap gap-2">
          <SatkerChip
            selected={satkerId === null}
            onClick={() => onSelectSatker(null)}
            accessibleName="Seluruh Kalimantan Utara"
          >
            Seluruh Kaltara
          </SatkerChip>
          {satkerList.map((s) => (
            <SatkerChip
              key={s.id}
              selected={satkerId === s.id}
              onClick={() => onSelectSatker(s.id)}
              accessibleName={s.name}
            >
              {labelSingkatSatker(s.name)}
            </SatkerChip>
          ))}
        </div>
      </fieldset>

      <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-3 sm:items-start">
        <AnimatePresence mode="wait">
          <motion.div
            key={sliceKey}
            className="flex flex-col items-center gap-3"
            variants={swapContent}
            initial="initial"
            animate="animate"
            exit="exit"
          >
            <DonutChart
              segments={[
                { kode: "LK", jumlah: lk, colorVar: "--warm-accent" },
                { kode: "PR", jumlah: pr, colorVar: "--warm-cream" },
              ]}
              trackColor="hsl(0 0% 100% / 0.12)"
              size={184}
              strokeWidth={22}
              center={
                <>
                  <span className="font-mono text-3xl font-semibold tabular-nums">
                    {totalDisplay}
                  </span>
                  <span className="text-[11px] text-[hsl(var(--warm-fg-muted))]">pegawai</span>
                </>
              }
            />
            <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1 text-sm">
              <span className="flex items-center gap-1.5">
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: "hsl(var(--warm-accent))" }}
                />
                <span className="tabular-nums">
                  LK {lk} · {Math.round((lk / totalGender) * 100)}%
                </span>
              </span>
              <span className="flex items-center gap-1.5">
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: "hsl(var(--warm-cream))" }}
                />
                <span className="tabular-nums">
                  PR {pr} · {Math.round((pr / totalGender) * 100)}%
                </span>
              </span>
            </div>
          </motion.div>
        </AnimatePresence>

        <AnimatePresence mode="wait">
          <motion.div
            key={sliceKey}
            className="flex flex-col justify-center gap-2"
            variants={swapContent}
            initial="initial"
            animate="animate"
            exit="exit"
          >
            <PemenuhanTile pemenuhan={pemenuhan} tahunAbk={tahunAbk} />
            <SelisihTile pemenuhan={pemenuhan} />
            <UsiaTile perUsiaGender={agregat.perUsiaGender} />
          </motion.div>
        </AnimatePresence>

        <div className="flex flex-col gap-6">
          <AnimatePresence mode="wait">
            <motion.div
              key={sliceKey}
              variants={swapContent}
              initial="initial"
              animate="animate"
              exit="exit"
            >
              <p className="mb-2 text-xs font-medium uppercase tracking-wide text-[hsl(var(--warm-fg-muted))]">
                Status Kepegawaian
              </p>
              <div className="space-y-1.5">
                {STATUS_ORDER.map((kode) => {
                  const jumlah = statusByKode.get(kode) ?? 0;
                  const pct = Math.round((jumlah / statusTotal) * 100);
                  return (
                    <div key={kode} className="flex items-center gap-2">
                      <span className="w-20 shrink-0 truncate text-[11px] text-[hsl(var(--warm-fg-muted))]">
                        {STATUS_KEPEGAWAIAN_LABELS[kode]}
                      </span>
                      <div
                        className="h-2 flex-1 overflow-hidden rounded-full bg-white/10"
                        role="img"
                        aria-label={`${STATUS_KEPEGAWAIAN_LABELS[kode]}: ${jumlah} (${pct}%)`}
                      >
                        <div
                          className="h-full rounded-full bg-[hsl(var(--warm-accent))] transition-[width] duration-500 ease-out motion-reduce:transition-none"
                          style={{ width: `${(jumlah / statusMax) * 100}%` }}
                        />
                      </div>
                      <span className="w-8 shrink-0 text-right font-mono text-xs font-semibold tabular-nums">
                        {jumlah}
                      </span>
                    </div>
                  );
                })}
              </div>
            </motion.div>
          </AnimatePresence>

          {showQuickActions && (
            <nav aria-label="Aksi cepat">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-[hsl(var(--warm-fg-muted))]">
                Aksi cepat
              </p>
              <motion.div
                className="grid grid-cols-2 gap-2"
                variants={staggerContainer}
                initial="hidden"
                animate="visible"
              >
                {QUICK_ACTIONS.map(({ label, href, icon: Icon }) => (
                  <motion.div key={href} variants={staggerItem} whileTap={tapScale}>
                    <LinkButton
                      href={href}
                      iconLeft={<Icon className="h-4 w-4 text-[hsl(var(--warm-accent))]" />}
                      className="min-h-11 w-full justify-center border border-[hsl(var(--warm-cream))]/15 bg-[hsl(var(--warm-cream))]/10 px-3 text-[hsl(var(--warm-fg))] backdrop-blur-sm transition-colors hover:border-[hsl(var(--warm-cream))]/25 hover:bg-[hsl(var(--warm-cream))]/20 focus-visible:ring-2 focus-visible:ring-[hsl(var(--warm-accent))] focus-visible:ring-offset-2 focus-visible:ring-offset-[hsl(var(--warm-900))]"
                    >
                      {label}
                    </LinkButton>
                  </motion.div>
                ))}
              </motion.div>
            </nav>
          )}
        </div>
      </div>
    </div>
  );
}
