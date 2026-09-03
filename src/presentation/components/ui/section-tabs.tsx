"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@bpsprovkaltara/design-system";

export type SectionTab = {
  href: string;
  label: string;
  /**
   * Prefix rute lain yang ikut menyalakan tab ini. Untuk rute anak yang tidak
   * punya tab sendiri dan tidak bersarang di bawah `href` — mis.
   * `/perencanaan/formasi/{id}` yang induknya kini tab Peta Jabatan.
   */
  matchPrefixes?: string[];
};

/**
 * Tab aktif = kecocokan prefix terpanjang. Prefix saja tidak cukup: di grup
 * Kepegawaian `/pegawai/status-data` cocok dengan tab `/pegawai` *dan* tab
 * `/pegawai/status-data`, jadi tanpa aturan "terpanjang menang" dua tab
 * menyala sekaligus. Sebaliknya exact saja bikin `/pegawai/{id}` tidak
 * menyalakan tab mana pun.
 */
export function resolveActiveTab(
  pathname: string,
  tabs: SectionTab[]
): string | undefined {
  return tabs
    .flatMap((tab) =>
      [tab.href, ...(tab.matchPrefixes ?? [])].map((prefix) => ({
        href: tab.href,
        prefix,
      }))
    )
    .filter(
      ({ prefix }) => pathname === prefix || pathname.startsWith(`${prefix}/`)
    )
    .sort((left, right) => right.prefix.length - left.prefix.length)[0]?.href;
}

/**
 * Sub-nav lokal untuk sibling route di bawah satu section (mis. /perencanaan,
 * /kenaikan-pangkat, /mutasi). Link-based (bukan Radix Tabs) — ini navigasi
 * route sungguhan tiap klik, bukan state di satu halaman.
 *
 * Kotak, bukan pill — samakan visual dengan komponen `Tabs` asli design
 * system (rounded-lg bg-muted + item aktif rounded-md bg-background
 * shadow-sm) biar satu bahasa sama tab non-route (mis. detail-tabs.tsx).
 */
export function SectionTabs({
  tabs,
  label,
}: {
  tabs: SectionTab[];
  label: string;
}) {
  const pathname = usePathname();
  const activeHref = resolveActiveTab(pathname, tabs);

  return (
    <nav
      aria-label={label}
      className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-muted p-1 text-muted-foreground"
    >
      {tabs.map((tab) => {
        const aktif = tab.href === activeHref;
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={aktif ? "page" : undefined}
            className={cn(
              "inline-flex items-center justify-center whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium leading-none transition-all",
              aktif
                ? "bg-background text-content-primary shadow-sm"
                : "hover:text-content-primary"
            )}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
