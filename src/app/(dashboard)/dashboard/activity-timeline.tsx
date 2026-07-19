"use client";

import { motion } from "motion/react";
import { History } from "lucide-react";
import { EmptyState } from "@bpsprovkaltara/design-system";
import { SectionCard } from "@/components/ui/section-card";
import { fadeUp, staggerContainer, staggerItem } from "@/shared/lib/motion";
import type { AktivitasItem } from "@/core/use-cases/dashboard/AktivitasTerakhir";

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
    <motion.div variants={fadeUp} initial="hidden" animate="visible">
      <SectionCard title="Aktivitas Terakhir" icon={<History className="h-4 w-4" />}>
        {items.length === 0 ? (
          <EmptyState
            illustration="empty"
            title="Belum ada aktivitas"
            description="Perubahan AK Bulanan dan Usulan KP akan muncul di sini."
            compact
          />
        ) : (
          <motion.ol
            className="space-y-0"
            variants={staggerContainer}
            initial="hidden"
            animate="visible"
          >
            {items.map((item, i) => {
              const waktu =
                typeof item.waktu === "string" ? new Date(item.waktu) : item.waktu;
              return (
              <motion.li
                key={`${waktu.getTime()}-${item.nama}-${i}`}
                variants={staggerItem}
                className="relative flex gap-3 pb-5 last:pb-0"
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
                    <span className="font-medium">{item.nama}</span> — {item.aksi.toLowerCase()}
                    {" "}
                    <span className="text-content-tertiary">({item.entitas})</span>
                  </p>
                  <p className="mt-0.5 text-xs text-content-tertiary">
                    {formatWaktu(waktu)}
                  </p>
                </div>
              </motion.li>
              );
            })}
          </motion.ol>
        )}
      </SectionCard>
    </motion.div>
  );
}
