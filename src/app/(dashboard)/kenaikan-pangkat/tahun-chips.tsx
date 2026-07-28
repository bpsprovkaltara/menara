import { LinkButton } from "@bpsprovkaltara/design-system";

/**
 * Chip navigasi tahun untuk halaman Kenaikan Pangkat.
 * Diekstrak dari page.tsx agar markup utama lebih bersih.
 */
export function TahunChips({
  pilihanTahun,
  tahunAktif,
  basePath = "/kenaikan-pangkat",
}: {
  pilihanTahun: number[];
  tahunAktif: number;
  basePath?: string;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-center gap-2">
      <span className="text-sm text-muted-foreground">Tahun proyeksi:</span>
      {pilihanTahun.map((t) => (
        <LinkButton size="sm"
          key={t}
          variant={t === tahunAktif ? "default" : "outline"}
          href={`${basePath}?tahun=${t}`}
        >
          {t}
        </LinkButton>
      ))}
    </div>
  );
}
