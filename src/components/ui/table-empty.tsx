import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { Inbox } from "lucide-react";
import { TableCell, TableRow } from "@bpsprovkaltara/design-system";

/**
 * TableEmpty — satu pola empty-state untuk semua tabel list.
 * Dirender sebagai row di dalam <TableBody> agar header kolom tetap terlihat.
 * Pakai icon SearchX untuk hasil filter kosong, default Inbox untuk data kosong.
 */
export function TableEmpty({
  colSpan,
  icon: Icon = Inbox,
  title,
  description,
  action,
}: {
  colSpan: number;
  icon?: LucideIcon;
  title: string;
  description?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <TableRow data-empty>
      <TableCell colSpan={colSpan} className="py-12 text-center">
        <div className="mx-auto flex max-w-md flex-col items-center gap-1.5">
          <div className="mb-1 flex size-10 items-center justify-center rounded-full bg-surface-sunken text-content-tertiary">
            <Icon className="size-5" aria-hidden />
          </div>
          <p className="text-sm font-medium text-foreground">{title}</p>
          {description ? (
            <p className="text-sm text-muted-foreground">{description}</p>
          ) : null}
          {action ? <div className="mt-2">{action}</div> : null}
        </div>
      </TableCell>
    </TableRow>
  );
}
