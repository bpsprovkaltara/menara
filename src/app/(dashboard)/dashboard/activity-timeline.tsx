import { Card } from "@/presentation/components/ui/card";
import type { AktivitasItem } from "@/core/use-cases/dashboard/AktivitasTerakhir";
import { buatKalimatAktivitas, waktuRelatif } from "./dashboard-presenters";

/** Perubahan AK Bulanan dan Usulan KP terbaru. */
export function ActivityTimeline({
  items,
  kini,
  cakupan,
}: {
  items: AktivitasItem[];
  kini: Date;
  cakupan: string;
}) {
  return (
    <Card variant="surface" className="p-4 sm:px-6 sm:py-5" role="region" aria-labelledby="dash-aktivitas">
      <h2 id="dash-aktivitas" className="text-[15px] font-semibold">
        Aktivitas terakhir
        <span className="ml-1.5 text-xs font-normal text-content-secondary">{cakupan}</span>
      </h2>
      {items.length === 0 ? (
        <p className="mt-1 text-sm text-content-secondary">
          Belum ada perubahan AK Bulanan atau Usulan KP.
        </p>
      ) : (
        <ol className="mt-1.5 divide-y divide-border-subtle">
          {items.map((item, i) => (
            <li key={`${item.waktu.getTime()}-${i}`} className="py-2 text-[13px]">
              <p>{buatKalimatAktivitas(item)}</p>
              <time dateTime={item.waktu.toISOString()} className="text-xs text-content-secondary">
                {waktuRelatif(item.waktu, kini)}
              </time>
            </li>
          ))}
        </ol>
      )}
    </Card>
  );
}
