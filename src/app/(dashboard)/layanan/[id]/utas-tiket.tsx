import { Paperclip } from "lucide-react";
import type { EntriRow } from "@/core/repositories/ITiketStore";
import type { StatusTiket } from "@/core/services/tiket-transisi";
import type { PeranSaya } from "@/core/use-cases/layanan/muat-tiket-berizin";
import { cn } from "@/presentation/lib/utils";
import { fmtUkuran, fmtWaktuWita, statusTiketLabel } from "@/shared/constants/layanan";

const FOKUS = "rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2";

function inisial(nama: string): string {
  return nama
    .split(/[\s,]+/)
    .filter((k) => /^\p{L}/u.test(k))
    .slice(0, 2)
    .map((k) => k[0])
    .join("")
    .toUpperCase();
}

/**
 * Utas tiket sebagai percakapan: tiap pesan diberi inisial dan pihaknya
 * (pemohon/petugas), pesan dari sisi pembaca diberi latar tenggelam, dan
 * perubahan status menjadi penanda linimasa dengan catatannya terbaca.
 * `id`/`tabIndex` tiap entri dipakai BalasForm untuk memindah fokus.
 */
export function UtasTiket({
  tiket,
  utas,
  peranSaya,
}: {
  tiket: { id: string; status: StatusTiket; pemilikPegawaiId: string };
  utas: EntriRow[];
  peranSaya: PeranSaya;
}) {
  return (
    // DS memberi `ol` indentasi dan angka bawaan; utas tidak memerlukannya.
    <ol className="list-none space-y-5 p-0">
      {utas.map((e) => {
        const waktu = <time dateTime={e.createdAt.toISOString()}>{fmtWaktuWita(e.createdAt)}</time>;

        if (e.jenis === "PERUBAHAN_STATUS") {
          const status = statusTiketLabel(e.statusBaru ?? tiket.status).toLowerCase();
          return (
            <li key={e.id} id={`entri-${e.id}`} tabIndex={-1} className={cn("flex gap-3", FOKUS)}>
              <span aria-hidden className="flex size-8 shrink-0 items-center justify-center">
                <span className="size-2.5 rounded-full bg-border-strong" />
              </span>
              <div className="min-w-0 flex-1 pt-1.5">
                <p className="text-sm text-muted-foreground">
                  <span className="font-medium text-foreground">{e.pengirim.nama}</span>{" "}
                  {`menandai tiket ${status}`} · {waktu}
                </p>
                {/* Catatan status (R2: di mana perubahan dilakukan / ke siapa diteruskan / alasan). */}
                {e.isi !== null && (
                  <p className="mt-2 max-w-prose whitespace-pre-wrap break-words rounded-lg border border-border-subtle bg-card px-3 py-2 text-sm text-foreground">
                    {e.isi}
                  </p>
                )}
              </div>
            </li>
          );
        }

        const pemohon = e.pengirim.pegawaiId === tiket.pemilikPegawaiId;
        const pihak = pemohon ? (peranSaya === "PEMILIK" ? "Anda" : "Pemohon") : "Petugas";
        const sisiSaya = (pemohon && peranSaya === "PEMILIK") || (!pemohon && peranSaya === "PENJAWAB");
        return (
          <li key={e.id} id={`entri-${e.id}`} tabIndex={-1} className={cn("flex gap-3", FOKUS)}>
            <span
              aria-hidden
              className={cn(
                "flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold",
                pemohon
                  ? "bg-surface-sunken text-content-primary ring-1 ring-border-subtle"
                  : "bg-brand-primary text-primary-foreground",
              )}
            >
              {inisial(e.pengirim.nama)}
            </span>
            <div
              className={cn(
                "min-w-0 flex-1 rounded-xl border px-4 py-3",
                sisiSaya ? "border-transparent bg-surface-sunken" : "border-border-subtle bg-card",
              )}
            >
              <p className="flex flex-wrap items-baseline gap-x-2 text-xs text-muted-foreground">
                <span className="text-sm font-semibold text-foreground">{e.pengirim.nama}</span>
                <span className="font-medium text-content-secondary">{pihak}</span>
                {/* Pemisah ikut waktu agar tidak menggantung di ujung baris saat membungkus. */}
                <span className="whitespace-nowrap">
                  <span aria-hidden>· </span>
                  {waktu}
                </span>
              </p>
              {e.isi !== null && (
                <p className="mt-1.5 max-w-prose whitespace-pre-wrap break-words text-sm leading-relaxed text-foreground">
                  {e.isi}
                </p>
              )}
              {e.lampiran.length > 0 && (
                <ul className="mt-3 flex list-none flex-wrap gap-2 p-0" aria-label="Lampiran">
                  {e.lampiran.map((l) => (
                    <li key={l.id} className="max-w-full">
                      {/* Unduhan API biasa: bukan navigasi in-app, jadi tidak lewat ds-link. */}
                      <a
                        href={`/api/v1/layanan/tiket/${tiket.id}/lampiran/${l.id}`}
                        download={l.namaTampil}
                        className="inline-flex max-w-full items-center gap-2 rounded-md border border-border-subtle bg-card px-2.5 py-1.5 text-sm transition-colors hover:bg-surface-sunken focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <Paperclip className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                        <span className="min-w-0 truncate font-medium text-primary">{l.namaTampil}</span>
                        <span className="shrink-0 text-xs text-muted-foreground">{fmtUkuran(l.ukuran)}</span>
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
