"use client";

import { useState, type ComponentProps } from "react";
import { Plus } from "lucide-react";
import {
  Button,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@bpsprovkaltara/design-system";
import { RencanaFormDrawer } from "./rencana-form-drawer";

type RencanaFormDrawerProps = ComponentProps<typeof RencanaFormDrawer>;

/**
 * Tombol ikon "+" (primary bila pegawai belum punya rencana, outline bila
 * sudah) dengan tooltip. Drawer dijalankan controlled (`open`/`onOpenChange`)
 * karena membungkus trigger dengan Tooltip tidak kompatibel dengan
 * `SheetTrigger asChild` di `FormDrawer` — `TooltipProvider`/`Tooltip` bukan
 * komponen yang meneruskan `onClick`/`ref` lewat Radix Slot, jadi klik tidak
 * pernah sampai ke handler pembuka Sheet bila trigger uncontrolled dipakai.
 */
export function RencanaAddTrigger({
  hasRencana,
  ...drawerProps
}: {
  hasRencana: boolean;
} & Omit<RencanaFormDrawerProps, "trigger" | "open" | "onOpenChange">) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <TooltipProvider delayDuration={200}>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              size="icon-sm"
              variant={hasRencana ? "outline" : "default"}
              className={
                hasRencana
                  ? "border-primary/40 text-primary hover:border-primary hover:bg-primary/5"
                  : undefined
              }
              aria-label="Buat Rencana"
              onClick={() => setOpen(true)}
            >
              <Plus className="h-3.5 w-3.5" />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="top">Buat Rencana</TooltipContent>
        </Tooltip>
      </TooltipProvider>
      <RencanaFormDrawer {...drawerProps} open={open} onOpenChange={setOpen} />
    </>
  );
}
