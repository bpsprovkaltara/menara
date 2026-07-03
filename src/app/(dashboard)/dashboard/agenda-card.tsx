import type { ReactNode } from "react";
import { Award, Palmtree } from "lucide-react";
import { cn } from "@bpsprovkaltara/design-system";
import { SectionCard } from "@/components/ui/section-card";
import type { AgendaKepegawaianResult } from "@/core/use-cases/dashboard/AgendaKepegawaian";

function AgendaMiniCard({
  title,
  icon,
  borderClass,
  item,
  emptyText,
}: {
  title: string;
  icon: ReactNode;
  borderClass: string;
  item: { count: number; namaTeratas: string[] };
  emptyText: string;
}) {
  return (
    <div
      className={cn(
        "rounded-xl border border-l-4 border-border-subtle bg-surface-raised p-4",
        borderClass
      )}
    >
      <div className="flex items-center gap-2 text-sm font-medium text-content-primary">
        {icon}
        {title}
      </div>
      <p className="mt-2 text-2xl font-semibold tabular-nums text-content-primary">
        {item.count}
      </p>
      {item.namaTeratas.length > 0 ? (
        <ul className="mt-2 space-y-0.5 text-xs text-content-secondary">
          {item.namaTeratas.map((nama) => (
            <li key={nama} className="truncate">
              {nama}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-xs text-content-tertiary">{emptyText}</p>
      )}
    </div>
  );
}

/**
 * "Apa yang akan datang?" — dari kondisi sekarang (komposisi) mengalir ke
 * agenda dekat: kenaikan pangkat ≤3 bulan & pensiun ≤6 bulan.
 */
export function AgendaSection({ agenda }: { agenda: AgendaKepegawaianResult }) {
  return (
    <SectionCard
      title="Agenda Kepegawaian"
      description="Yang akan datang dalam waktu dekat"
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <AgendaMiniCard
          title="Naik Pangkat ≤ 3 Bulan"
          icon={<Award className="h-4 w-4 text-feedback-success" />}
          borderClass="border-l-feedback-success"
          item={agenda.kenaikanPangkat}
          emptyText="Tidak ada pegawai yang layak naik pangkat dalam 3 bulan ke depan."
        />
        <AgendaMiniCard
          title="Pensiun ≤ 6 Bulan"
          icon={<Palmtree className="h-4 w-4 text-feedback-warning" />}
          borderClass="border-l-feedback-warning"
          item={agenda.pensiun}
          emptyText="Tidak ada pegawai yang memasuki masa pensiun dalam 6 bulan ke depan."
        />
      </div>
    </SectionCard>
  );
}
