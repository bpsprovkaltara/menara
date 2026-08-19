import Link from "next/link";

export interface SatkerRailOption {
  /** null = pill "Semua Satker". */
  id: string | null;
  nama: string;
  kode: string | null;
  /** Angka ringkas di sisi kanan pill, mis. "12/15". Opsional untuk opsi "Semua". */
  badge?: string;
}

function buildHref(
  basePath: string,
  params: { [key: string]: string | string[] | undefined },
  satkerId: string | null
): string {
  const sp = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (typeof value === "string" && value.trim()) sp.set(key, value);
  }
  if (satkerId) {
    sp.set("satkerId", satkerId);
  } else {
    sp.delete("satkerId");
  }
  sp.delete("page");
  return `${basePath}?${sp.toString()}`;
}

export function PetaJabatanSatkerRail({
  options,
  satkerAktif,
  params,
  basePath = "/perencanaan/peta-jabatan",
}: {
  options: SatkerRailOption[];
  satkerAktif: string | null;
  params: { [key: string]: string | string[] | undefined };
  /** Rute tujuan link — dipakai ulang oleh /perencanaan/proyeksi dan /perencanaan/rencana. */
  basePath?: string;
}) {
  if (options.length === 0) return null;

  return (
    <nav aria-label="Pilih satuan kerja">
      <ul className="flex flex-wrap gap-2">
        {options.map((option) => {
          const active = option.id === satkerAktif;
          const key = option.id ?? "__semua__";
          return (
            <li key={key}>
              <Link
                href={buildHref(basePath, params, option.id)}
                aria-current={active ? "page" : undefined}
                aria-label={
                  option.badge ? `${option.nama}, ${option.badge}` : option.nama
                }
                className={`flex min-h-11 items-center gap-2 rounded-full border px-3 py-2 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ${
                  active
                    ? "border-transparent bg-primary text-primary-foreground"
                    : "border-border-subtle bg-card text-foreground hover:bg-surface-sunken"
                }`}
              >
                {option.kode !== undefined && option.id !== null && (
                  <span className="font-mono text-xs">{option.kode ?? "—"}</span>
                )}
                <span className="font-medium">{option.nama}</span>
                {option.badge && (
                  <span
                    className={`rounded px-1.5 py-0.5 text-xs ${
                      active
                        ? "bg-primary-foreground/20"
                        : "bg-surface-sunken text-content-tertiary"
                    }`}
                  >
                    {option.badge}
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
