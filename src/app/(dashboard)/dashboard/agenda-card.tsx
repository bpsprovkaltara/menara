import { Card } from "@/presentation/components/ui/card";
import { cn } from "@/presentation/lib/utils";
import type { AgendaBulan } from "./dashboard-presenters";

const MAKS_ACARA = 3;

/** Pensiun dan periode kenaikan pangkat enam bulan ke depan, per bulan. */
export function AgendaSection({ bulan, cakupan }: { bulan: AgendaBulan[]; cakupan: string }) {
  return (
    <Card variant="surface" className="p-4 sm:px-6 sm:py-5" role="region" aria-labelledby="dash-agenda">
      <h2 id="dash-agenda" className="text-[15px] font-semibold">
        Agenda enam bulan ke depan
        <span className="ml-1.5 text-xs font-normal text-content-secondary">{cakupan}</span>
      </h2>
      <ol className="mt-4 grid sm:grid-flow-col sm:auto-cols-fr">
        {bulan.map((b) => (
          <li
            key={b.key}
            className={cn(
              "min-w-0 border-t py-2 max-sm:grid max-sm:grid-cols-[4.5rem_minmax(0,1fr)] sm:border-t-2 sm:pr-2.5 sm:pt-2.5",
              b.acara.length ? "border-border-subtle sm:border-content-primary" : "border-border-subtle",
            )}
          >
            <p className="text-[13px] text-content-secondary">{b.label}</p>
            {b.acara.length === 0 ? (
              <p className="text-xs text-content-secondary sm:mt-2">Tidak ada agenda</p>
            ) : (
              <ul className="space-y-2 sm:mt-2">
                {b.acara.slice(0, MAKS_ACARA).map((a) => (
                  <li key={a.key} className="text-[13px] leading-snug">
                    <p className="font-semibold">{a.judul}</p>
                    <p className="tabular-nums">{a.tanggal}</p>
                    <p className="break-words text-xs text-content-secondary">{a.rincian}</p>
                  </li>
                ))}
                {b.acara.length > MAKS_ACARA && (
                  <li className="text-xs text-content-secondary">+{b.acara.length - MAKS_ACARA} lainnya</li>
                )}
              </ul>
            )}
          </li>
        ))}
      </ol>
    </Card>
  );
}
