"use client";

import { Fragment } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@bpsprovkaltara/design-system";
import { buildCrumbs } from "./breadcrumb-config";
import { useBreadcrumbOverrides } from "./breadcrumb-context";
import { isSectionTabPath } from "./section-tab-config";
import type { NavItem } from "./nav-config";

export function AppBreadcrumb({
  navItems,
  role,
}: {
  navItems: NavItem[];
  role: string | undefined;
}) {
  const pathname = usePathname();
  const overrides = useBreadcrumbOverrides();
  const crumbs = buildCrumbs(pathname, navItems, overrides);

  // Satu crumb hanya mengulang judul PageHeader tepat di bawahnya.
  if (crumbs.length <= 1) return null;

  // Di halaman yang sudah jadi tab, SectionTabs sudah menyampaikan hal yang
  // sama — breadcrumb mundur.
  if (isSectionTabPath(pathname, role)) return null;

  // Parent crumb ganda sebagai target "kembali" — satu baris, satu sumber
  // kebenaran, gantikan BackLink terpisah yang dulu menduplikasi trail ini.
  const parent = crumbs[crumbs.length - 2];

  return (
    <div className="mb-3 flex items-center gap-1.5">
      <Link
        href={parent.href}
        aria-label={`Kembali ke ${parent.label}`}
        className="-ml-1.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-content-tertiary transition-colors hover:bg-surface-sunken hover:text-content-primary"
      >
        <ArrowLeft className="h-4 w-4" />
      </Link>
      <Breadcrumb>
        {/* Lebih rapat dari default DS (text-caption + gap-1.5 sm:gap-2.5):
            breadcrumb adalah orientasi sekunder, bukan judul halaman. */}
        <BreadcrumbList className="gap-1 text-xs sm:gap-1.5">
          {crumbs.map((crumb) => (
            // Separator adalah sibling <li> dari item (pola DS), bukan anak — hindari li-dalam-li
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
  );
}
