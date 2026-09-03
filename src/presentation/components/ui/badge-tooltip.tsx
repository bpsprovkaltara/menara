"use client";

import type { ReactNode } from "react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@bpsprovkaltara/design-system";

/**
 * Bungkus badge/elemen kecil dengan tooltip penjelasan singkat.
 * Dipakai dari server component: halaman cukup mengoper teks penjelasan,
 * interaktivitas tooltip ditangani di sini.
 */
export function BadgeTooltip({
  children,
  content,
}: {
  children: ReactNode;
  content: string;
}) {
  if (!content) return <>{children}</>;
  return (
    <TooltipProvider delayDuration={200}>
      <Tooltip>
        <TooltipTrigger asChild>
          <span className="inline-flex cursor-help">{children}</span>
        </TooltipTrigger>
        <TooltipContent side="top" className="max-w-64">
          {content}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
