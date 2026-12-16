import { Check, X } from "lucide-react";
import { cn } from "@/presentation/lib/utils";
import { tahapSuratTugas, type TahapSuratTugas } from "@/core/services/surat-tugas";

const LANGKAH = [
  { tahap: "DIAJUKAN", label: "Diajukan" },
  { tahap: "DIPROSES", label: "Diproses" },
  { tahap: "SIAP_TTD", label: "Siap ditandatangani" },
  { tahap: "SELESAI", label: "Selesai" },
] as const satisfies ReadonlyArray<{ tahap: TahapSuratTugas; label: string }>;

/**
 * Penelusur tahap surat tugas (spec surat tugas §3). Tahap diturunkan dari status dan waktu
 * kunci; tidak ada yang disimpan. Tiket yang ditolak atau dibatalkan menampilkan dua langkah:
 * asal penolakan (sebelum atau sesudah diproses) tidak disimpan, jadi tidak ditebak.
 */
export function TahapSuratTugasTracker({ status, siapTtdPada }: { status: string; siapTtdPada: Date | null }) {
  const tahap = tahapSuratTugas(status, siapTtdPada);
  const gagal = tahap === "DITOLAK" || tahap === "DIBATALKAN";
  const langkah = gagal
    ? [LANGKAH[0], { tahap, label: tahap === "DITOLAK" ? "Ditolak" : "Dibatalkan" }]
    : LANGKAH;
  const indeks = langkah.findIndex((l) => l.tahap === tahap);
  // Naskah yang sudah selesai: semua langkah tercapai, tidak ada yang "sedang berjalan".
  const selesai = tahap === "SELESAI";

  return (
    <nav aria-label="Tahap permintaan surat tugas">
      <ol className="flex items-center">
        {langkah.map((l, i) => {
          const lewat = i < indeks || (selesai && i === indeks);
          const sekarang = i === indeks && !selesai;
          const terakhirGagal = gagal && i === indeks;
          return (
            <li key={l.tahap} className={cn("flex items-center", i < langkah.length - 1 && "flex-1")}>
              <span
                aria-current={sekarang || terakhirGagal ? "step" : undefined}
                className="flex items-center gap-2"
              >
                <span
                  aria-hidden
                  className={cn(
                    "flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-medium",
                    terakhirGagal && "bg-destructive/10 text-destructive ring-2 ring-destructive/30",
                    !terakhirGagal && lewat && "bg-brand-primary text-primary-foreground",
                    !terakhirGagal &&
                      sekarang &&
                      "bg-brand-primary text-primary-foreground ring-2 ring-brand-primary/30 ring-offset-2",
                    !terakhirGagal && !lewat && !sekarang && "bg-surface-sunken text-content-tertiary",
                  )}
                >
                  {terakhirGagal ? (
                    <X className="h-4 w-4" />
                  ) : lewat ? (
                    <Check className="h-4 w-4" />
                  ) : (
                    i + 1
                  )}
                </span>
                <span
                  className={cn(
                    "text-sm font-medium max-sm:sr-only",
                    terakhirGagal
                      ? "text-destructive"
                      : sekarang
                        ? "text-content-primary"
                        : lewat
                          ? "text-content-secondary"
                          : "text-content-tertiary",
                    // Pada layar sempit hanya tahap kini yang tampak; sisanya untuk pembaca layar.
                    (sekarang || terakhirGagal) && "max-sm:not-sr-only",
                  )}
                >
                  {l.label}
                  <span className="sr-only">
                    {terakhirGagal ? " (status akhir)" : sekarang ? " (tahap saat ini)" : lewat ? " (selesai)" : " (belum)"}
                  </span>
                </span>
              </span>
              {i < langkah.length - 1 && (
                <span aria-hidden className={cn("mx-3 hidden h-px flex-1 sm:block", i < indeks ? "bg-brand-primary" : "bg-border")} />
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
