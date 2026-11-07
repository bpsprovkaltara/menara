"use client";

import Link from "next/link";
import { RowDetailLink } from "@/presentation/components/ui/row-detail-link";

// Client-side so <Link> is created next to RowDetailLink's Children.only:
// passed from a Server Component it can arrive as an unresolved lazy node.
export function RowDetail({ href, label }: { href: string; label: string }) {
  return (
    <RowDetailLink asChild label={label}>
      <Link href={href} />
    </RowDetailLink>
  );
}
