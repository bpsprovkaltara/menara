import Link from "next/link";
import type { PetaJabatanResult } from "@/core/use-cases/abk/PetaJabatan";

function buildHref(
  basePath: string,
  params: { [key: string]: string | string[] | undefined },
  satkerId: string
): string {
  const sp = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (typeof value === "string" && value.trim()) sp.set(key, value);
  }
  sp.set("satkerId", satkerId);
  sp.delete("page");
  return `${basePath}?${sp.toString()}`;
}

export function PetaJabatanSatkerRail({
  options,
  satkerAktif,
  params,
  basePath = "/perencanaan/peta-jabatan",
}: {
  options: PetaJabatanResult["satkerOptions"];
  satkerAktif: string | null;
  params: { [key: string]: string | string[] | undefined };
  /** Rute tujuan link — dipakai ulang oleh /perencanaan/proyeksi. */
  basePath?: string;
}) {
  if (options.length === 0) return null;

  return (
    <nav aria-label="Pilih satuan kerja">
      <ul className="flex flex-wrap gap-2">
        {options.map((option) => {
          const active = option.id === satkerAktif;
          return (
            <li key={option.id}>
              <Link
                href={buildHref(basePath, params, option.id)}
                aria-current={active ? "page" : undefined}
                aria-label={`${option.nama}, ${option.totalAktual} dari ${option.totalKebutuhan} kebutuhan terisi`}
                className={`flex min-h-11 items-center gap-2 rounded-full border px-3 py-2 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ${
                  active
                    ? "border-transparent bg-primary text-primary-foreground"
                    : "border-border-subtle bg-card text-foreground hover:bg-surface-sunken"
                }`}
              >
                <span className="font-mono text-xs">{option.kode ?? "—"}</span>
                <span className="font-medium">{option.nama}</span>
                <span
                  className={`rounded px-1.5 py-0.5 text-xs ${
                    active
                      ? "bg-primary-foreground/20"
                      : "bg-surface-sunken text-content-tertiary"
                  }`}
                >
                  {option.totalAktual}/{option.totalKebutuhan}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
