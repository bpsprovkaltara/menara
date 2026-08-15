"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@bpsprovkaltara/design-system";

export type SectionTab = { href: string; label: string };

/**
 * Tab aktif = kecocokan href terpanjang. Prefix saja tidak cukup: di grup
 * Kepegawaian `/pegawai/status-data` cocok dengan tab `/pegawai` *dan* tab
 * `/pegawai/status-data`, jadi tanpa aturan "terpanjang menang" dua tab
 * menyala sekaligus. Sebaliknya exact saja bikin `/pegawai/{id}` tidak
 * menyalakan tab mana pun.
 */
export function resolveActiveTab(
  pathname: string,
  hrefs: string[]
): string | undefined {
  return hrefs
    .filter((href) => pathname === href || pathname.startsWith(`${href}/`))
    .sort((a, b) => b.length - a.length)[0];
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
  const activeHref = resolveActiveTab(
    pathname,
    tabs.map((tab) => tab.href)
  );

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
