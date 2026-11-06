"use client";

import { Fragment } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/presentation/components/ui/breadcrumb";
import {
  SectionTabs,
  type SectionTab,
} from "@/presentation/components/patterns/section-tabs";
import { buildCrumbs } from "@/presentation/components/layout/breadcrumb-config";
import { useBreadcrumbOverrides } from "@/presentation/components/layout/breadcrumb-context";
import { isSectionTabPath } from "@/presentation/components/layout/section-tab-config";
import { NAV_ICONS, type NavIconKey, type NavItem } from "@/presentation/components/layout/nav-config";
import { renderNavLink } from "@/presentation/lib/ds-link";

/**
 * Nav standar tiap segmen top-level: breadcrumb DI ATAS tab bar + icon modul
 * bulat sebagai awalan (icon tetap sama sepanjang modul, tidak berubah per
 * tab/sub-halaman). Menggantikan `AppBreadcrumb`/`BreadcrumbSlot` (di bawah
 * tab bar, tanpa icon) — pola ini lahir dari trial di `/perencanaan`
 * (Ringkasan), disetujui, sekarang jadi standar global dipakai tiap
 * route-group `layout.tsx`, baik yang punya tab bar maupun yang tidak
 * (`tabs` boleh `[]`).
 *
 * `icon` adalah `NavIconKey` (string), BUKAN komponen ikon langsung — Server
 * Component (layout.tsx) tidak bisa mengoper referensi fungsi/komponen ke
 * Client Component ("Only plain objects can be passed..."), jadi resolusi
 * ke komponen lucide-react terjadi di sini lewat `NAV_ICONS`.
 */
export function ModuleNav({
  tabs,
  label,
  navItems,
  role,
  icon,
  tabPathname,
}: {
  tabs: SectionTab[];
  label: string;
  navItems: NavItem[];
  role: string | undefined;
  icon: NavIconKey;
  /** Menimpa pathname hanya untuk penentuan tab aktif (mis. detail dari tab lain). */
  tabPathname?: string;
}) {
  const Icon = NAV_ICONS[icon];
  const pathname = usePathname();
  const overrides = useBreadcrumbOverrides();
  const crumbs = buildCrumbs(pathname, navItems, overrides);
  const hidden = isSectionTabPath(pathname, role);

  return (
    <>
      {!hidden && (
        <div className="mb-3 flex items-center gap-2">
          <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-brand-primary/10 text-brand-primary">
            <Icon className="size-3.5" />
          </span>
          <Breadcrumb>
            <BreadcrumbList className="gap-1 pl-0 text-xs sm:gap-1.5">
              {crumbs.map((crumb) => (
                <Fragment key={crumb.href}>
                  <BreadcrumbItem>
                    {crumb.isLast ? (
                      <BreadcrumbPage className="font-medium text-foreground">
                        {crumb.label}
                      </BreadcrumbPage>
                    ) : (
                      <BreadcrumbLink asChild>
                        <Link
                          href={crumb.href}
                          className="text-content-tertiary transition-colors hover:text-foreground"
                        >
                          {crumb.label}
                        </Link>
                      </BreadcrumbLink>
                    )}
                  </BreadcrumbItem>
                  {!crumb.isLast && <BreadcrumbSeparator className="[&>svg]:size-3" />}
                </Fragment>
              ))}
            </BreadcrumbList>
          </Breadcrumb>
        </div>
      )}
      {tabs.length > 1 && (
        <div className="mb-6">
          <SectionTabs
            tabs={tabs}
            label={label}
            pathname={tabPathname ?? pathname}
            renderLink={renderNavLink}
          />
        </div>
      )}
    </>
  );
}
