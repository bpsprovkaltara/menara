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
import { buildCrumbs } from "@/presentation/components/layout/breadcrumb-config";
import { useBreadcrumbOverrides } from "@/presentation/components/layout/breadcrumb-context";
import { findActiveIconKey } from "@/presentation/components/layout/dashboard-shell-helpers";
import { NAV_ICONS, type NavItem } from "@/presentation/components/layout/nav-config";

/**
 * Breadcrumb global dengan ikon modul bulat di awal — dipasang sekali di
 * `DashboardShell` sehingga seluruh segmen berbagi orientasi yang seragam
 * tanpa perlu `layout.tsx` berulang per modul.
 */
export function AppBreadcrumb({ navItems }: { navItems: NavItem[] }) {
  const pathname = usePathname();
  const overrides = useBreadcrumbOverrides();
  const crumbs = buildCrumbs(pathname, navItems, overrides);

  if (crumbs.length === 0) return null;

  const Icon = NAV_ICONS[findActiveIconKey(pathname, navItems)];

  return (
    <div className="mb-3 flex items-center gap-2">
      <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-brand-primary/10 text-brand-primary">
        <Icon className="size-3.5" aria-hidden />
      </span>
      <Breadcrumb>
        <BreadcrumbList className="gap-1 pl-0 text-xs sm:gap-1.5">
          {crumbs.map((crumb) => (
            <Fragment key={crumb.href}>
              <BreadcrumbItem>
                {crumb.isLast ? (
                  // Key per label: label dinamis (SetBreadcrumbLabel) masuk dengan fade, bukan muncul tiba-tiba.
                  <BreadcrumbPage
                    key={crumb.label}
                    className="font-medium text-foreground animate-in fade-in-0 duration-200 ease-out"
                  >
                    {crumb.label}
                  </BreadcrumbPage>
                ) : (
                  <BreadcrumbLink asChild>
                    <Link
                      href={crumb.href}
                      className="text-content-tertiary transition-colors duration-fast ease-out hover:text-foreground"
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
