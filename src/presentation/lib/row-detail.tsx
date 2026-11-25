"use client";

import { Eye } from "lucide-react";
import Link from "next/link";
import { Button } from "@/presentation/components/ui/button";

// Same markup as the DS RowDetailLink (ghost icon-sm Button + Eye), built here
// because its asChild path injects the icon via cloneElement props, which React
// dev flags as a missing-key list child. Remove once the design system fixes it.
export function RowDetail({ href, label }: { href: string; label: string }) {
  return (
    <Button asChild variant="ghost" size="icon-sm">
      <Link href={href} aria-label={label} title={label}>
        <Eye className="h-4 w-4" aria-hidden="true" />
      </Link>
    </Button>
  );
}
