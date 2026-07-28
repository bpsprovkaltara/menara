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

      <div className="mt-8 grid grid-cols-1 gap-8 sm:grid-cols-[1fr_auto] sm:items-center">
        <AnimatePresence mode="wait">
          <motion.div
            key={sliceKey}
            variants={swapContent}
            initial="initial"
            animate="animate"
            exit="exit"
          >
            <p className="text-xs font-medium uppercase tracking-wide text-[hsl(var(--warm-fg-muted))]">
              Total Pegawai
            </p>
            <p className="mt-1 font-mono text-5xl font-semibold tabular-nums">
              {totalDisplay}
            </p>
          </motion.div>
        </AnimatePresence>

        <AnimatePresence mode="wait">
          <motion.div
            key={sliceKey}
            className="flex flex-col gap-8 sm:flex-row sm:items-center sm:gap-10"
            variants={swapContent}
            initial="initial"
            animate="animate"
            exit="exit"
          >
            <div className="flex items-center gap-5">
              <DonutChart
                segments={[
                  { kode: "LK", jumlah: lk, colorVar: "--warm-accent" },
                  { kode: "PR", jumlah: pr, colorVar: "--warm-cream" },
                ]}
                trackColor="hsl(0 0% 100% / 0.12)"
                center={
                  <>
                    <span className="font-mono text-xl font-semibold tabular-nums">
                      {totalDisplay}
                    </span>
                    <span className="text-[10px] text-[hsl(var(--warm-fg-muted))]">pegawai</span>
                  </>
                }
              />
              <div className="space-y-2 text-sm">
                <div className="flex items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: "hsl(var(--warm-accent))" }}
                  />
                  <span className="tabular-nums">
                    LK {lk} · {Math.round((lk / totalGender) * 100)}%
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: "hsl(var(--warm-cream))" }}
                  />
                  <span className="tabular-nums">
                    PR {pr} · {Math.round((pr / totalGender) * 100)}%
                  </span>
                </div>
              </div>
            </div>

            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-[hsl(var(--warm-fg-muted))]">
                Status Kepegawaian
              </p>
              <div className="mt-2 grid w-fit grid-cols-2 gap-x-6 gap-y-3">
                {STATUS_ORDER.map((kode) => (
                  <div key={kode}>
                    <p className="whitespace-nowrap text-[11px] text-[hsl(var(--warm-fg-muted))]">
                      {STATUS_KEPEGAWAIAN_LABELS[kode]}
                    </p>
                    <p className="font-mono text-lg font-semibold tabular-nums">
                      {statusByKode.get(kode) ?? 0}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>

      {showQuickActions && (
        <div className="mt-8 border-t border-[hsl(var(--warm-cream))]/30 pt-5">
          <nav aria-label="Aksi cepat">
            <p className="mb-2 text-right text-xs font-semibold uppercase tracking-wide text-[hsl(var(--warm-fg-muted))]">
              Aksi cepat
            </p>
            <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:justify-end">
              {QUICK_ACTIONS.map(({ label, href, icon: Icon }) => (
                <LinkButton
                  key={href}
                  href={href}
                  iconLeft={<Icon className="h-4 w-4" />}
                  className="min-h-11 justify-center border border-[hsl(var(--warm-cream))] bg-[hsl(var(--warm-cream))] px-3 text-[hsl(var(--warm-950))] hover:bg-white sm:px-4"
                >
                  {label}
                </LinkButton>
              ))}
            </div>
          </nav>
        </div>
      )}
    </div>
  );
}
