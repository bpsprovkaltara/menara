"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import {
  UserPlus,
  Send,
  ClipboardList,
  ArrowLeftRight,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@bpsprovkaltara/design-system";
import { DonutChart } from "@/components/charts/donut-chart";
import { useCountUp } from "@/shared/hooks/use-count-up";
import { STATUS_KEPEGAWAIAN_LABELS } from "@/shared/constants";
import {
  hoverLift,
  swapContent,
  tapScale,
  transitionBase,
} from "@/shared/lib/motion";
import type { SatkerAgregat, SatkerInfo } from "@/core/use-cases/dashboard/RingkasanStatistikSDM";

// Urutan tetap 2×2 (baris 1: PNS, CPNS — baris 2: PPPK, PNS TB), bukan urutan
// kemunculan di data (Map bisa datang dalam urutan apa saja).
const STATUS_ORDER = ["PNS", "CPNS", "PPPK", "PNS_TB"] as const;

// Didefinisikan di modul client (LucideIcon tidak bisa diserialisasi
// server→client) — page hanya mengirim flag showQuickActions. Rute Master
// Unit Kerja belum punya halaman — diganti Mutasi Pegawai.
const QUICK_ACTIONS: { label: string; href: string; icon: LucideIcon }[] = [
  { label: "Tambah Pegawai", href: "/pegawai", icon: UserPlus },
  { label: "Usulan Kenaikan", href: "/kenaikan-pangkat/usulan", icon: Send },
  { label: "Rekap ABK", href: "/perencanaan", icon: ClipboardList },
  { label: "Mutasi Pegawai", href: "/mutasi/pegawai", icon: ArrowLeftRight },
];

function SatkerChip({
  selected,
  onClick,
  children,
  layoutId,
}: {
  selected: boolean;
  onClick: () => void;
  children: React.ReactNode;
  layoutId: string;
}) {
  return (
    <motion.button
      type="button"
      onClick={onClick}
      whileTap={tapScale}
      className={cn(
        "relative shrink-0 rounded-full px-3.5 py-1.5 text-xs font-medium",
        selected
          ? "text-[hsl(var(--warm-950))]"
          : "text-[hsl(var(--warm-fg-muted))] hover:text-[hsl(var(--warm-fg))]"
      )}
    >
      {selected && (
        <motion.span
          layoutId={layoutId}
          className="absolute inset-0 rounded-full bg-[hsl(var(--warm-accent))]"
          transition={transitionBase}
        />
      )}
      {!selected && (
        <span className="absolute inset-0 rounded-full bg-[hsl(var(--warm-fg))]/12 transition-colors hover:bg-[hsl(var(--warm-fg))]/20" />
      )}
      <span className="relative z-10">{children}</span>
    </motion.button>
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

      {/* Chips satker — layoutId memindahkan pill aktif antar opsi. */}
      <div className="mt-5 flex flex-wrap gap-2">
        <SatkerChip
          selected={satkerId === null}
          onClick={() => onSelectSatker(null)}
          layoutId="satker-chip-pill"
        >
          Seluruh Kaltara
        </SatkerChip>
        {satkerList.map((s) => (
          <SatkerChip
            key={s.id}
            selected={satkerId === s.id}
            onClick={() => onSelectSatker(s.id)}
            layoutId="satker-chip-pill"
          >
            {s.name}
          </SatkerChip>
        ))}
      </div>

      <div
        className={cn(
          "mt-8 grid grid-cols-1 gap-8 sm:grid-cols-[1fr_auto] sm:items-center",
          showQuickActions && "lg:grid-cols-[auto_1fr_auto]"
        )}
      >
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
            <p className="mt-1 font-display text-5xl font-semibold tabular-nums">
              {totalDisplay}
            </p>
          </motion.div>
        </AnimatePresence>

        {/* Aksi Cepat — di mobile/tablet turun ke bawah statistik (order-last),
            di lg duduk di antara total dan donut. Style selaras chips hero. */}
        {showQuickActions && (
          <div className="order-last grid grid-cols-2 gap-3 lg:order-none lg:mx-auto lg:w-fit">
            {QUICK_ACTIONS.map(({ label, href, icon: Icon }) => (
              <motion.div key={href} whileHover={hoverLift} whileTap={tapScale}>
                <Link
                  href={href}
                  className="flex items-center gap-2.5 rounded-xl bg-[hsl(var(--warm-fg))]/12 px-3.5 py-2.5 text-sm font-medium text-[hsl(var(--warm-fg))] transition-colors duration-200 hover:bg-[hsl(var(--warm-fg))]/20"
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  {label}
                </Link>
              </motion.div>
            ))}
          </div>
        )}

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
                    <span className="font-display text-xl font-semibold tabular-nums">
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
                    <p className="font-display text-lg font-semibold tabular-nums">
                      {statusByKode.get(kode) ?? 0}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
