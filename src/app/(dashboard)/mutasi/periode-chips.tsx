import { LinkButton } from "@bpsprovkaltara/design-system";

/**
 * Chip navigasi periode untuk halaman Mutasi & Tugas Belajar.
 * Diekstrak dari page.tsx agar markup utama lebih bersih.
 */
export function PeriodeChips({
  periodes,
  periodeAktif,
  modul,
}: {
  periodes: string[];
  periodeAktif: string;
  modul: string;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-center gap-2">
      <span className="text-sm text-muted-foreground">Periode:</span>
      {periodes.map((p) => (
        <LinkButton size="sm"
          key={p}
          variant={p === periodeAktif ? "default" : "outline"}
          href={`/mutasi?periode=${encodeURIComponent(p)}&modul=${modul}`}
        >
          {p}
        </LinkButton>
      ))}
    </div>
  );
}
