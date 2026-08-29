import { cn } from "@bpsprovkaltara/design-system";
import { fmtSelisih, nadaSelisih, type NadaSelisih } from "@/shared/utils/selisih";

/**
 * Badge selisih ABK: kebutuhan − tersedia. Tanda selalu di teks (`+3` / `-2`);
 * warna hanya penguat, senada dengan chart selisih (coral `--chart-4` untuk
 * kekurangan, teal `--chart-3` untuk kelebihan) supaya satu layar tidak
 * memakai dua bahasa warna untuk konsep yang sama.
 *
 * Teks memakai token gelap ber-kontras tinggi (≥7:1 di kanvas hangat), bukan
 * `--chart-*` mentah yang terlalu terang untuk teks kecil.
 */
const NADA_CLASS: Record<NadaSelisih, string> = {
  kekurangan: "bg-[hsl(var(--chart-4)/0.16)] text-[hsl(var(--warm-800))]",
  kelebihan: "bg-[hsl(var(--chart-3)/0.16)] text-[hsl(var(--chart-5))]",
  seimbang: "bg-surface-sunken text-content-secondary",
};

export function SelisihBadge({
  selisih,
  className,
}: {
  selisih: number;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-block rounded px-2 py-0.5 text-xs font-semibold tabular-nums",
        NADA_CLASS[nadaSelisih(selisih)],
        className,
      )}
    >
      {fmtSelisih(selisih)}
    </span>
  );
}
