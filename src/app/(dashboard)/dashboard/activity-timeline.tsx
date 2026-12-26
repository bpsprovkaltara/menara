"use client";

import type { CSSProperties } from "react";
import { History } from "lucide-react";
import { EmptyState } from "@/presentation/components/patterns/empty-state";
import { SectionCard } from "@/presentation/components/patterns/section-card";
import { buatKalimatAktivitas } from "./dashboard-presenters";
import type { AktivitasItem } from "@/core/use-cases/dashboard/AktivitasTerakhir";

/** Stagger standar motion: 40 ms per item, maksimal 6 item yang ditunda (`.menara-stagger`). */
const jedaMasuk = (i: number) => ({ "--jeda": `${Math.min(i, 5) * 40}ms` }) as CSSProperties;

const formatWaktu = (d: Date | string) =>
  new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(typeof d === "string" ? new Date(d) : d);

/**
 * "Apa yang baru terjadi?" — 8 aktivitas AuditLog terbaru, garis waktu
 * vertikal (dot + garis) custom.
 */
export function ActivityTimeline({ items }: { items: AktivitasItem[] }) {
  return (
    <div>
      <SectionCard title="Aktivitas Terakhir" icon={<History className="h-4 w-4" />}>
        {items.length === 0 ? (
          <EmptyState
            illustration="empty"
            title="Belum ada aktivitas"
            description="Perubahan AK Bulanan dan Usulan KP akan muncul di sini."
            compact
          />
        ) : (
          <ol className="space-y-0">
            {items.map((item, i) => {
              const waktu =
                typeof item.waktu === "string" ? new Date(item.waktu) : item.waktu;
              return (
              <li
                key={`${waktu.getTime()}-${item.nama}-${i}`}
                className="relative flex gap-3 pb-5 last:pb-0 menara-stagger animate-in fade-in-0 slide-in-from-bottom-1 fill-mode-backwards duration-200 ease-out"
                style={jedaMasuk(i)}
              >
                {i < items.length - 1 && (
                  <span
                    className="absolute left-[5px] top-3 h-full w-px bg-border-subtle"
                    aria-hidden
                  />
                )}
                <span className="relative mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-brand-primary" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm text-content-primary">
                    {buatKalimatAktivitas(item)}
                  </p>
                  <p className="mt-0.5 text-xs text-content-tertiary">
                    {formatWaktu(waktu)}
                  </p>
                </div>
              </li>
              );
            })}
          </ol>
        )}
      </SectionCard>
    </div>
  );
}
