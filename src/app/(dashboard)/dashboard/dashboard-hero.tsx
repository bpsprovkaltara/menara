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
import { swapContent } from "@/shared/lib/motion";
import { labelSingkatSatker } from "./dashboard-presenters";
import type { SatkerAgregat, SatkerInfo } from "@/core/use-cases/dashboard/RingkasanStatistikSDM";

// Urutan tetap 2×2 (baris 1: PNS, CPNS — baris 2: PPPK, PNS TB), bukan urutan
// kemunculan di data (Map bisa datang dalam urutan apa saja).
const STATUS_ORDER = ["PNS", "CPNS", "PPPK", "PNS_TB"] as const;

// Midpoint tiap band usia (dari RingkasanStatistikSDM.KELOMPOK_USIA) untuk
// mengaproksimasi rata-rata usia dari agregat band. Band terbuka (≤30, ≥51)
// pakai asumsi rentang kerja realistis (bukan 0/200) supaya tidak bias ekstrem.
const MID_USIA: Record<string, number> = {
  "≤ 30 tahun": 25,
  "31–40 tahun": 35.5,
  "41–50 tahun": 45.5,
  "≥ 51 tahun": 54.5,
};

/** Tile KPI ringkas untuk kolom tengah hero: angka besar + label kecil. */
function KpiTile({
  value,
  unit,
  label,
}: {
  value: number | null;
  unit?: string;
  label: string;
}) {
  return (
    <div className="rounded-xl border border-[hsl(var(--warm-cream))]/20 bg-white/5 px-4 py-2">
      <p className="font-mono text-2xl font-semibold tabular-nums text-[hsl(var(--warm-fg))]">
        {value === null ? "—" : value}
        {value !== null && unit && (
          <span className="ml-0.5 text-sm font-normal text-[hsl(var(--warm-fg-muted))]">{unit}</span>
        )}
      </p>
      <p className="text-[11px] leading-tight text-[hsl(var(--warm-fg-muted))]">{label}</p>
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
  showQuickActions,
}: {
  sapaan: string;
  namaUser: string;
  satkerList: SatkerInfo[];
  satkerId: string | null;
  onSelectSatker: (id: string | null) => void;
  agregat: SatkerAgregat;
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

  // KPI kolom tengah: % PNS, jumlah fungsional, rata-rata usia (aproksimasi
  // dari band usia — bukan tanggal lahir mentah, jadi aman dari sisi PII).
  const persenPns = Math.round(
    ((statusByKode.get("PNS") ?? 0) / Math.max(1, agregat.total)) * 100,
  );
  const fungsionalJumlah =
    agregat.perJenisJabatan.find((j) => j.kode === "FUNGSIONAL")?.jumlah ?? 0;
  let totalUsia = 0;
  let hitungUsia = 0;
  for (const u of agregat.perUsiaGender) {
    const c = u.lk + u.pr;
    totalUsia += (MID_USIA[u.kelompok] ?? 0) * c;
    hitungUsia += c;
  }
  const rataUsia = hitungUsia > 0 ? Math.round(totalUsia / hitungUsia) : null;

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
            <KpiTile value={persenPns} unit="%" label="PNS dari total" />
            <KpiTile value={fungsionalJumlah} label="Jabatan fungsional" />
            <KpiTile value={rataUsia} unit="th" label="Rata-rata usia" />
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
              <div className="grid grid-cols-2 gap-2">
                {QUICK_ACTIONS.map(({ label, href, icon: Icon }) => (
                  <LinkButton
                    key={href}
                    href={href}
                    iconLeft={<Icon className="h-4 w-4" />}
                    className="min-h-11 justify-center border border-[hsl(var(--warm-cream))] bg-[hsl(var(--warm-cream))] px-3 text-[hsl(var(--warm-950))] hover:bg-white"
                  >
                    {label}
                  </LinkButton>
                ))}
              </div>
            </nav>
          )}
        </div>
      </div>
    </div>
  );
}
