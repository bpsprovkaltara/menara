import { StatusBadge } from "@/presentation/components/ui/status-badge";
import type { StatusTiket as Status } from "@/core/services/tiket-transisi";
import type { PeranSaya } from "@/core/use-cases/layanan/muat-tiket-berizin";
import { labelMenunggu, statusTiketLabel, statusTiketVariant } from "@/shared/constants/layanan";

/**
 * Status tiket dari kursi pembaca. "Terbuka" polos tidak diberi badge karena
 * label menunggu sudah menyatakannya; giliran pembaca ditonjolkan karena itu
 * yang perlu ditindak. Status lain (ditutup, dsb.) tetap berbadge.
 */
export function StatusTiket({
  tiket,
  peran,
  className,
}: {
  tiket: { status: Status; menungguPetugasSejak: Date | null };
  peran: PeranSaya;
  className?: string;
}) {
  const menunggu = labelMenunggu(tiket, peran);
  // "Diproses petugas" mengulang badge "Diproses", jadi tidak ditulis dua kali.
  const sembunyikan = menunggu === "Ditutup" || menunggu === "Diproses petugas";
  // shortcut: mencocokkan teks presenter; jadikan flag di layanan.ts bila ada status lain yang butuh giliran.
  const giliranSaya = menunggu === "Menunggu Anda";
  return (
    <div className={className ?? "flex flex-wrap items-center gap-x-2 gap-y-1"}>
      {tiket.status !== "TERBUKA" && (
        <StatusBadge variant={statusTiketVariant(tiket.status)}>{statusTiketLabel(tiket.status)}</StatusBadge>
      )}
      {!sembunyikan &&
        (giliranSaya ? (
          <StatusBadge variant="pending" className="gap-1.5">
            <span aria-hidden className="size-1.5 rounded-full bg-current" />
            {menunggu}
          </StatusBadge>
        ) : (
          <span className="text-sm text-muted-foreground">{menunggu}</span>
        ))}
    </div>
  );
}
