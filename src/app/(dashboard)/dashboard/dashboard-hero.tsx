"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import {
  UserPlus,
  Send,
  ClipboardList,
  ArrowLeftRight,
  TriangleAlert,
  CircleCheck,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@bpsprovkaltara/design-system";
import { SatkerFilterChips, type SatkerChipItem } from "@/presentation/components/app/satker-filter-chips";
import { useCountUp } from "@/presentation/hooks/use-count-up";
import { STATUS_KEPEGAWAIAN_LABELS } from "@/shared/constants";
import { swapContent, staggerContainer, staggerItem, tapScale } from "@/shared/lib/motion";
import {
  hitungPemenuhan,
  ringkasAtensiPemenuhan,
  type PemenuhanSlice,
  type SegmenPemenuhan,
} from "./dashboard-presenters";
import type { SatkerAgregat, SatkerInfo } from "@/core/use-cases/dashboard/RingkasanStatistikSDM";
import { AppLinkButton } from "@/presentation/lib/ds-link";

// Urutan tetap 2×2 (baris 1: PNS, CPNS — baris 2: PPPK, PNS TB), bukan urutan
// kemunculan di data (Map bisa datang dalam urutan apa saja).
const STATUS_ORDER = ["PNS", "CPNS", "PPPK", "PNS_TB"] as const;

/**
 * Kolom bukti di kanan headline. Bukan kartu di dalam kartu — pemisahnya garis:
 * hairline atas saat kolom menumpuk (<lg), garis kiri saat berdampingan (lg+).
 */
const KOLOM_BUKTI_CLASS =
  "border-t border-[hsl(var(--warm-cream))]/15 pt-5 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0";

/** Label kolom di dalam hero — kalimat, bukan eyebrow uppercase ber-tracking. */
const LABEL_KOLOM_CLASS = "text-sm font-medium text-[hsl(var(--warm-fg))]";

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
 * --warm-accent vs --warm-cream ≈ 1.57:1 (WCAG relative luminance), jauh di
 * bawah 3:1 — tiap bar bertumpuk di hero wajib memberi pembatas garis pada
 * segmen non-pertama supaya batasnya terbaca tanpa bergantung beda warna.
 */
const PEMBATAS_SEGMEN_CLASS = "border-l border-[hsl(var(--warm-950))]/30";

/**
 * Kolom "Pemenuhan jabatan": persen sebaris dengan labelnya, bar horizontal
 * bertumpuk (terpetakan / belum dipetakan / konflik dari ABK), legenda ber-angka,
 * lalu satu baris atensi yang menyebut apa yang perlu diurus.
 */
function PemenuhanKolom({
  pemenuhan,
  tahunAbk,
}: {
  pemenuhan: PemenuhanSlice | null;
  tahunAbk: number | null;
}) {
  const hasil = hitungPemenuhan(pemenuhan);
  const persenDisplay = useCountUp(hasil?.persen ?? 0);
  const atensi = ringkasAtensiPemenuhan(hasil);
  const IkonAtensi = atensi?.nada === "aman" ? CircleCheck : TriangleAlert;

  return (
    <div className={KOLOM_BUKTI_CLASS}>
      <div className="flex items-baseline justify-between gap-3">
        <p className={LABEL_KOLOM_CLASS}>Pemenuhan jabatan</p>
        <p className="font-mono text-xl font-semibold tabular-nums text-[hsl(var(--warm-fg))]">
          {hasil ? `${persenDisplay}%` : "—"}
        </p>
      </div>

      {/* Legenda di bawah membawa seluruh angka secara semantik, jadi bar
          murni dekoratif — aria-hidden, bukan role="img" + aria-label
          (pola itu di kolom Status mengumumkan angka dua kali). */}
      <div
        className="mt-2 flex h-2.5 w-full overflow-hidden rounded-full bg-white/10"
        aria-hidden="true"
      >
        {hasil?.segmen.map((s, i) => (
          <div
            key={s.kode}
            className={cn(
              "h-full min-w-[2px] transition-[width] duration-500 ease-out motion-reduce:transition-none",
              i > 0 && PEMBATAS_SEGMEN_CLASS,
            )}
            style={{ width: `${s.lebar}%`, backgroundColor: WARNA_SEGMEN_PEMENUHAN[s.kode] }}
          />
        ))}
      </div>

      {hasil ? (
        <>
          <ul className="mt-2 space-y-0.5">
            {hasil.segmen.map((s) => (
              <li
                key={s.kode}
                className="flex items-center gap-2 text-xs leading-tight text-[hsl(var(--warm-fg-muted))]"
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
          {atensi && (
            // Nada dibawa ikon dan kalimat, bukan warna saja. --warm-accent di
            // atas --warm-900 ≈ 6.4:1.
            <p className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs leading-tight">
              <IkonAtensi
                className="h-3.5 w-3.5 shrink-0 text-[hsl(var(--warm-accent))]"
                aria-hidden="true"
              />
              <span className="text-[hsl(var(--warm-fg))]">{atensi.teks}</span>
              <Link
                href="/perencanaan"
                className="rounded-sm font-medium text-[hsl(var(--warm-accent))] underline underline-offset-2 hover:text-[hsl(var(--warm-fg))] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--warm-accent))] focus-visible:ring-offset-2 focus-visible:ring-offset-[hsl(var(--warm-900))]"
              >
                Perencanaan
              </Link>
            </p>
          )}
          <p className="mt-1.5 text-xs leading-tight text-[hsl(var(--warm-fg-muted))]">
            ABK {tahunAbk} · kebutuhan {pemenuhan!.kebutuhan}
          </p>
        </>
      ) : (
        <p className="mt-2.5 text-xs leading-tight text-[hsl(var(--warm-fg-muted))]">
          Belum ada data ABK untuk cakupan ini
        </p>
      )}
    </div>
  );
}

/** Kolom "Status Kepegawaian": empat bar berskala independen. */
function StatusKolom({ perStatusKepegawaian }: { perStatusKepegawaian: SatkerAgregat["perStatusKepegawaian"] }) {
  const statusByKode = new Map(perStatusKepegawaian.map((s) => [s.kode, s.jumlah]));
  // Skala bar status kepegawaian: tiap status bar independen (bukan share
  // kumulatif) supaya kategori kecil (PPPK, PNS TB) tetap terbaca meski PNS
  // dominan. statusMax = bar terpanjang, statusTotal = denominator persen.
  const statusMax = Math.max(1, ...STATUS_ORDER.map((k) => statusByKode.get(k) ?? 0));
  const statusTotal = Math.max(1, [...statusByKode.values()].reduce((a, b) => a + b, 0));

  return (
    <div className={KOLOM_BUKTI_CLASS}>
      <p className={LABEL_KOLOM_CLASS}>Status kepegawaian</p>
      <div className="mt-2.5 space-y-2">
        {STATUS_ORDER.map((kode) => {
          const jumlah = statusByKode.get(kode) ?? 0;
          const pct = Math.round((jumlah / statusTotal) * 100);
          return (
            <div key={kode} className="flex items-center gap-2">
              <span className="w-28 shrink-0 truncate text-xs text-[hsl(var(--warm-fg-muted))]">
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

/**
 * Hero band: "Saya melihat apa?" — konteks satker ditetapkan di satu tempat
 * (chips), semua section di bawah mengikuti pilihan ini.
 *
 * Puncaknya satu angka: total pegawai dengan suara editorial Fraunces
 * (`.font-display`, yang DESIGN.md memang peruntukkan bagi hero dashboard),
 * cakupannya dinyatakan sebagai kalimat di bawahnya — bukan eyebrow. Donut
 * jenis kelamin dan histogram usia dibuang dari sini: keduanya subset dari
 * Piramida Usia di `komposisi-panels.tsx` satu section di bawah, dan hero tidak
 * perlu jadi versi mini dari apa yang menyusulnya. Sisanya bukti yang tak punya
 * rumah lain — pemenuhan ABK (berikut baris atensinya) dan status kepegawaian.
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
  const sliceKey = satkerId ?? "kaltara";

  // Deret chip cakupan data: "Seluruh Kaltara" (id null) + tiap satker. Label
  // "Seluruh Kaltara" di-override eksplisit; satker pakai labelSingkatSatker
  // di dalam SatkerFilterChips.
  const satkerChips: SatkerChipItem[] = [
    { id: null, nama: "Seluruh Kalimantan Utara", label: "Seluruh Kaltara" },
    ...satkerList.map((s) => ({ id: s.id, nama: s.name })),
  ];
  // Nama panjang cakupan terpilih — dipakai sebagai kalimat di bawah angka
  // besar, menggantikan eyebrow "Cakupan data" di atas chips.
  const namaCakupan = satkerChips.find((c) => c.id === satkerId)?.nama ?? "cakupan terpilih";

  return (
    <div className="overflow-hidden rounded-2xl bg-gradient-to-br from-[hsl(var(--warm-950))] via-[hsl(var(--warm-900))] to-[hsl(var(--warm-800))] p-6 text-[hsl(var(--warm-fg))] shadow-elevation-2">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        {/* Warna eksplisit: base rule DS `:where(h1..h6){color:content-primary}`
            mengalahkan inheritance dari parent, bukan cuma mewarisi. */}
        <h1 className="text-sm font-normal text-[hsl(var(--warm-fg-muted))]">
          {sapaan}, <span className="font-semibold text-[hsl(var(--warm-fg))]">{namaUser}</span>
        </h1>

        <fieldset className="min-w-0">
          {/* Cakupan dinyatakan sebagai kalimat di bawah angka besar, jadi
              legend-nya cukup untuk pembaca layar — eyebrow visualnya hilang
              tanpa mengorbankan semantik fieldset/legend. */}
          <legend className="sr-only">Cakupan data</legend>
          <SatkerFilterChips
            variant="hero"
            selectedId={satkerId}
            onSelect={onSelectSatker}
            items={satkerChips}
          />
        </fieldset>
      </div>

      {/* Satu momen motion untuk seluruh region yang bergantung slice — bukan
          tiga entrance identik seperti versi sebelumnya. Chips dan aksi cepat
          di luar: keduanya tidak berubah saat satker diganti. */}
      <AnimatePresence mode="wait">
        <motion.div
          key={sliceKey}
          className="mt-4 grid gap-5 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)_minmax(0,1fr)] lg:gap-8"
          variants={swapContent}
          initial="initial"
          animate="animate"
          exit="exit"
        >
          <div className="min-w-0">
            <p
              className="font-display text-5xl font-semibold leading-none text-[hsl(var(--warm-fg))]"
              // .font-display memasang font-feature-settings sendiri, yang
              // mengalahkan `tabular-nums` dari Tailwind — `tnum` dipasang di
              // sini supaya lebar angka tidak bergoyang selama count-up.
              style={{ fontFeatureSettings: '"ss01" 1, "onum" 1, "tnum" 1' }}
            >
              {totalDisplay}
            </p>
            <p className="mt-2 text-sm text-[hsl(var(--warm-fg-muted))]">
              pegawai di {namaCakupan}
            </p>

            <div
              className="mt-4 flex h-2 w-full overflow-hidden rounded-full bg-white/10"
              aria-hidden="true"
            >
              <div
                className="h-full transition-[width] duration-500 ease-out motion-reduce:transition-none"
                style={{
                  width: `${(lk / totalGender) * 100}%`,
                  backgroundColor: "hsl(var(--warm-accent))",
                }}
              />
              <div
                className={cn(
                  "h-full transition-[width] duration-500 ease-out motion-reduce:transition-none",
                  PEMBATAS_SEGMEN_CLASS,
                )}
                style={{
                  width: `${(pr / totalGender) * 100}%`,
                  backgroundColor: "hsl(var(--warm-cream))",
                }}
              />
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1 text-xs">
              <span className="flex items-center gap-1.5">
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: "hsl(var(--warm-accent))" }}
                />
                <span className="tabular-nums text-[hsl(var(--warm-fg-muted))]">
                  LK {lk} · {Math.round((lk / totalGender) * 100)}%
                </span>
              </span>
              <span className="flex items-center gap-1.5">
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: "hsl(var(--warm-cream))" }}
                />
                <span className="tabular-nums text-[hsl(var(--warm-fg-muted))]">
                  PR {pr} · {Math.round((pr / totalGender) * 100)}%
                </span>
              </span>
            </div>
          </div>

          <PemenuhanKolom pemenuhan={pemenuhan} tahunAbk={tahunAbk} />
          <StatusKolom perStatusKepegawaian={agregat.perStatusKepegawaian} />
        </motion.div>
      </AnimatePresence>

      {showQuickActions && (
        <nav
          aria-label="Aksi cepat"
          className="mt-4 border-t border-[hsl(var(--warm-cream))]/15 pt-4"
        >
          <motion.div
            className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap"
            variants={staggerContainer}
            initial="hidden"
            animate="visible"
          >
            {QUICK_ACTIONS.map(({ label, href, icon: Icon }) => (
              <motion.div key={href} variants={staggerItem} whileTap={tapScale}>
                <AppLinkButton
                  href={href}
                  iconLeft={<Icon className="h-4 w-4 shrink-0 text-[hsl(var(--warm-accent))]" />}
                  className="min-h-11 w-full justify-center whitespace-normal sm:w-auto sm:justify-start border border-[hsl(var(--warm-cream))]/15 bg-[hsl(var(--warm-cream))]/10 px-3 py-2 text-center leading-tight text-[hsl(var(--warm-fg))] transition-colors hover:border-[hsl(var(--warm-cream))]/25 hover:bg-[hsl(var(--warm-cream))]/20 focus-visible:ring-2 focus-visible:ring-[hsl(var(--warm-accent))] focus-visible:ring-offset-2 focus-visible:ring-offset-[hsl(var(--warm-900))]"
                >
                  {label}
                </AppLinkButton>
              </motion.div>
            ))}
          </motion.div>
        </nav>
      )}
    </div>
  );
}
