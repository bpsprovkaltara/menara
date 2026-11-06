import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { LinkButton } from "@/presentation/components/ui/link-button";
import {
  TablePagination,
  type TablePaginationProps,
} from "@/presentation/components/ui/table-pagination";
import {
  type PaginationLinkRenderProps,
} from "@/presentation/components/ui/pagination";

/**
 * Adapter tautan kerangka Next.js. Semua navigasi in-app DS lewat sini —
 * jangan `href` mentah pada RowDetailLink / LinkButton / FilterChips /
 * TablePagination / SectionTabs / AppShell.
 */
export function renderNavLink(item: { href?: string }, children: ReactNode) {
  return <Link href={item.href ?? "#"}>{children}</Link>;
}

export function renderPaginationLink({
  isActive,
  href,
  ...props
}: PaginationLinkRenderProps) {
  return (
    <Link {...props} href={href ?? "#"} aria-current={isActive ? "page" : undefined} />
  );
}

export { RowDetail } from "./row-detail";

type AppLinkButtonProps = {
  href: string;
  children: ReactNode;
} & Omit<ComponentProps<typeof LinkButton>, "asChild" | "href" | "children">;

export function AppLinkButton({ href, children, ...props }: AppLinkButtonProps) {
  return (
    <LinkButton asChild {...props}>
      <Link href={href}>{children}</Link>
    </LinkButton>
  );
}

export function AppTablePagination(props: TablePaginationProps) {
  return (
    <TablePagination
      {...props}
      renderLink={props.hrefForPage ? renderPaginationLink : props.renderLink}
    />
  );
}
