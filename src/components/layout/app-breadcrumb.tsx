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
} from "@bpsprovkaltara/design-system";
import { buildCrumbs } from "./breadcrumb-config";
import { useBreadcrumbOverrides } from "./breadcrumb-context";
import type { NavItem } from "./nav-config";

export function AppBreadcrumb({ navItems }: { navItems: NavItem[] }) {
  const pathname = usePathname();
  const overrides = useBreadcrumbOverrides();
  const crumbs = buildCrumbs(pathname, navItems, overrides);

  if (crumbs.length === 0) return null;

  return (
    <Breadcrumb>
      {/* Override lokal: lebih compact dari default DS (gap-1.5 sm:gap-2.5 + text-caption).
          flex-nowrap membatalkan flex-wrap DS — di dalam topbar setinggi tetap, path
          yang membungkus akan meluber keluar dari header. */}
      <BreadcrumbList className="flex-nowrap gap-1 overflow-hidden text-xs sm:gap-1.5">
        {crumbs.map((crumb) => (
          // Separator adalah sibling <li> dari item (pola DS), bukan anak — hindari li-dalam-li
          <Fragment key={crumb.href}>
            <BreadcrumbItem>
              {crumb.isLast ? (
                // Label terakhir — potong di mobile agar tidak overflow
                <BreadcrumbPage className="max-w-[160px] truncate text-xs font-medium text-foreground md:max-w-[280px]">
                  {crumb.label}
                </BreadcrumbPage>
              ) : (
                <BreadcrumbLink asChild>
                  <Link
                    href={crumb.href}
                    className="max-w-[120px] truncate text-content-tertiary transition-colors hover:text-foreground md:max-w-[200px]"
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
  );
}
