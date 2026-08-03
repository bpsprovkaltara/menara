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

  // Satu crumb hanya mengulang judul PageHeader tepat di bawahnya.
  if (crumbs.length <= 1) return null;

  return (
    <Breadcrumb className="mb-3">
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
  );
}
